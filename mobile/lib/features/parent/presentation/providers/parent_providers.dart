import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sikshalaya/core/providers/core_providers.dart';
import 'package:sikshalaya/features/auth/presentation/providers/parent_providers.dart';
import 'package:sikshalaya/features/parent/data/datasources/parent_remote_data_source.dart';
import 'package:sikshalaya/features/parent/data/models/child_assessment_detail_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_attendance_summary_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_dashboard_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_fee_summary_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_behaviour_summary_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_profile_model.dart';
import 'package:sikshalaya/features/parent/data/models/parent_notification_model.dart';
import 'package:sikshalaya/features/parent/data/models/parent_profile_model.dart';
import 'package:sikshalaya/core/services/shared_preferences_service.dart';
import 'package:sikshalaya/features/notifications/data/models/notification_sync_service.dart';
import 'package:sikshalaya/features/parent/presentation/providers/parent_finance_provider.dart';

final parentRemoteDataSourceProvider =
    Provider.autoDispose<ParentRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return ParentRemoteDataSource(apiClient);
});

final parentProfileProvider =
    FutureProvider.autoDispose<ParentProfileModel>((ref) async {
  final dataSource = ref.watch(parentRemoteDataSourceProvider);
  return dataSource.getParentProfile();
});

class ParentNotificationsNotifier
    extends AsyncNotifier<List<ParentNotificationModel>> {
  @override
  Future<List<ParentNotificationModel>> build() async {
    final dataSource = ref.watch(parentRemoteDataSourceProvider);
    final cache = ref.watch(sharedPreferencesServiceProvider);

    // 1. Try loading from cache
    final cacheData =
        NotificationSyncService.loadFromCache(isParent: true, cache: cache);
    if (cacheData != null) {
      if (!NotificationSyncService.isCacheExpired(cacheData)) {
        _backgroundFetch(dataSource, cache);
        return cacheData.items;
      }
    }

    // 2. Force fresh fetch if cache is empty or expired
    return _fetchFresh(dataSource, cache);
  }

  Future<List<ParentNotificationModel>> _fetchFresh(
    ParentRemoteDataSource dataSource,
    SharedPreferencesService cache,
  ) async {
    try {
      final items = await NotificationSyncService.fetchAndMerge(
        fetchNotifications: () => dataSource.getNotifications(),
        fetchNotices: () => dataSource.getNotices(),
        isParent: true,
        cache: cache,
      );
      return items;
    } catch (e) {
      final cacheData =
          NotificationSyncService.loadFromCache(isParent: true, cache: cache);
      if (cacheData != null) {
        return cacheData.items;
      }
      rethrow;
    }
  }

  Future<void> _backgroundFetch(
    ParentRemoteDataSource dataSource,
    SharedPreferencesService cache,
  ) async {
    try {
      final items = await _fetchFresh(dataSource, cache);
      state = AsyncValue.data(items);
    } catch (_) {}
  }

  Future<void> markAsRead(ParentNotificationModel item) async {
    if (item.isRead) return;

    final previousList = state.value;
    if (previousList == null) return;

    // 1. Optimistic list update
    final updatedList = previousList.map((n) {
      if (n.id == item.id && n.type == item.type) {
        return n.copyWith(isRead: true);
      }
      return n;
    }).toList();
    state = AsyncValue.data(updatedList);

    // 2. Optimistic unread count update
    final previousCount =
        ref.read(parentUnreadNotificationsCountProvider).value;
    if (previousCount != null && previousCount > 0) {
      ref
          .read(parentUnreadNotificationsCountProvider.notifier)
          .updateCount(previousCount - 1);
    }

    try {
      final dataSource = ref.read(parentRemoteDataSourceProvider);
      final cache = ref.read(sharedPreferencesServiceProvider);

      await NotificationSyncService.markAsRead(
        item: item,
        apiCall: () => item.type == 'notice'
            ? dataSource.markNoticeAsRead(item.id)
            : dataSource.markNotificationAsRead(item.id),
        currentItems: previousList,
        isParent: true,
        cache: cache,
      );
    } catch (e) {
      // 3. Rollback on failure
      state = AsyncValue.data(previousList);
      if (previousCount != null) {
        ref
            .read(parentUnreadNotificationsCountProvider.notifier)
            .updateCount(previousCount);
      }
      rethrow;
    }
  }

  Future<void> markAllAsRead() async {
    final previousList = state.value;
    if (previousList == null) return;

    // 1. Optimistic list update
    final updatedList =
        previousList.map((n) => n.copyWith(isRead: true)).toList();
    state = AsyncValue.data(updatedList);

    // 2. Optimistic count update
    final previousCount =
        ref.read(parentUnreadNotificationsCountProvider).value;
    ref.read(parentUnreadNotificationsCountProvider.notifier).clear();

    try {
      final dataSource = ref.read(parentRemoteDataSourceProvider);
      final cache = ref.read(sharedPreferencesServiceProvider);

      await NotificationSyncService.markAllAsRead(
        currentItems: previousList,
        markNotificationsApi: () => dataSource.markAllNotificationsAsRead(),
        markNoticesApi: () => dataSource.markAllNoticesAsRead(),
        isParent: true,
        cache: cache,
      );
    } catch (e) {
      // 3. Rollback on failure
      state = AsyncValue.data(previousList);
      if (previousCount != null) {
        ref
            .read(parentUnreadNotificationsCountProvider.notifier)
            .updateCount(previousCount);
      }
      rethrow;
    }
  }
}

final parentNotificationsProvider = AsyncNotifierProvider<
    ParentNotificationsNotifier, List<ParentNotificationModel>>(() {
  return ParentNotificationsNotifier();
});

class ParentUnreadCountNotifier extends AsyncNotifier<int> {
  @override
  Future<int> build() async {
    final dataSource = ref.watch(parentRemoteDataSourceProvider);
    final cache = ref.watch(sharedPreferencesServiceProvider);

    final cachedCount = cache.getParentUnreadCountCache();
    if (cachedCount != null) {
      final cacheData =
          NotificationSyncService.loadFromCache(isParent: true, cache: cache);
      if (cacheData != null &&
          !NotificationSyncService.isCacheExpired(cacheData)) {
        return cachedCount;
      }
    }

    try {
      final count = await dataSource.getUnreadNotificationsCount();
      await cache.setParentUnreadCountCache(count);
      return count;
    } catch (_) {
      if (cachedCount != null) {
        return cachedCount;
      }
      rethrow;
    }
  }

  void updateCount(int count) {
    state = AsyncValue.data(count);
    final cache = ref.read(sharedPreferencesServiceProvider);
    cache.setParentUnreadCountCache(count);
  }

  void clear() {
    updateCount(0);
  }
}

final parentUnreadNotificationsCountProvider =
    AsyncNotifierProvider<ParentUnreadCountNotifier, int>(() {
  return ParentUnreadCountNotifier();
});

final parentChildAccessValidatorProvider = Provider<bool Function(int)>((ref) {
  final session = ref.watch(parentAuthSessionProvider);
  return (childId) {
    if (session == null) return false;
    final childrenList = session.children;
    return childrenList.any((child) => child.id == childId);
  };
});

// Family-based providers for Child Details

final childProfileProvider = FutureProvider.family
    .autoDispose<ChildProfileModel, int>((ref, studentId) async {
  final dataSource = ref.watch(parentRemoteDataSourceProvider);
  return dataSource.getChildProfile(studentId);
});

final childDashboardProvider = FutureProvider.family
    .autoDispose<ChildDashboardModel, int>((ref, studentId) async {
  final dataSource = ref.watch(parentRemoteDataSourceProvider);
  return dataSource.getChildDashboard(studentId);
});

final childAttendanceProvider = FutureProvider.family
    .autoDispose<ChildAttendanceSummaryModel, int>((ref, studentId) async {
  final dataSource = ref.watch(parentRemoteDataSourceProvider);
  return dataSource.getChildAttendance(studentId);
});

final childFeesProvider = FutureProvider.family
    .autoDispose<ChildFeeSummaryModel, int>((ref, studentId) async {
  final dataSource = ref.watch(parentRemoteDataSourceProvider);
  return dataSource.getChildFees(studentId);
});

final childAssessmentsProvider = FutureProvider.family
    .autoDispose<List<ChildAssessmentDetailModel>, int>((ref, studentId) async {
  final dataSource = ref.watch(parentRemoteDataSourceProvider);
  return dataSource.getChildAssessments(studentId);
});

final childBehaviourProvider = FutureProvider.family
    .autoDispose<ChildBehaviourSummaryModel, int>((ref, studentId) async {
  final dataSource = ref.watch(parentRemoteDataSourceProvider);
  return dataSource.getChildBehaviour(studentId);
});

// Aggregated metrics provider for parent dashboard home screen
final parentDashboardOverviewProvider =
    FutureProvider.autoDispose<Map<String, dynamic>>((ref) async {
  final session = ref.watch(parentAuthSessionProvider);
  if (session == null || session.children.isEmpty) {
    return {
      'attendance': null,
      'performance': null,
      'behaviour': null,
      'totalPendingAmount': 0.0,
      'overdueCount': 0,
    };
  }

  final dataSource = ref.watch(parentRemoteDataSourceProvider);

  // Watch all child dashboards & attendance to rebuild this provider reactively when they change
  final dashboardFutures = session.children
      .map((c) => ref.watch(childDashboardProvider(c.id).future));
  final attendanceFutures = session.children
      .map((c) => ref.watch(childAttendanceProvider(c.id).future));
      
  final financeAggregated = await ref.watch(financeDashboardProvider(null).future);

  try {
    final dashboards = await Future.wait(dashboardFutures);
    final attendances = await Future.wait(attendanceFutures);

    double totalAttendance = 0;
    double totalAcademics = 0;
    double totalBehaviour = 0;
    double totalPendingFees = 0;
    int overdueFeesCount = 0;
    int countAttendance = 0;
    int countAcademics = 0;
    int countBehaviour = 0;

    for (final a in attendances) {
      if (a != null) {
        totalAttendance += a.percentage;
        countAttendance++;
      }
    }

    for (final d in dashboards) {
      if (d.academicsPct != null) {
        totalAcademics += d.academicsPct!;
        countAcademics++;
      }
      if (d.behaviourScore != null) {
        totalBehaviour += d.behaviourScore!;
        countBehaviour++;
      }
    }

    if (financeAggregated != null && financeAggregated['summary'] != null) {
       totalPendingFees = (financeAggregated['summary']['outstandingBalance'] ?? 0.0).toDouble();
       final overdueAmt = (financeAggregated['summary']['overdueAmount'] ?? 0.0).toDouble();
       if (overdueAmt > 0) overdueFeesCount = 1;
    }

    return {
      'attendance':
          countAttendance > 0 ? totalAttendance / countAttendance : null,
      'performance':
          countAcademics > 0 ? totalAcademics / countAcademics : null,
      'behaviour': countBehaviour > 0 ? totalBehaviour / countBehaviour : null,
      'totalPendingAmount': totalPendingFees,
      'overdueCount': overdueFeesCount,
    };
  } catch (_) {
    return {
      'attendance': null,
      'performance': null,
      'behaviour': null,
      'totalPendingAmount': 0.0,
      'overdueCount': 0,
    };
  }
});

final dashboardMetricsProvider =
    FutureProvider.autoDispose<Map<String, double?>>((ref) async {
  final overview = await ref.watch(parentDashboardOverviewProvider.future);
  return {
    'attendance': overview['attendance'] as double?,
    'performance': overview['performance'] as double?,
  };
});

class ParentProfileEditState {
  final bool isSubmitting;
  final String? errorMessage;
  final bool isSuccess;

  const ParentProfileEditState({
    this.isSubmitting = false,
    this.errorMessage,
    this.isSuccess = false,
  });

  ParentProfileEditState copyWith({
    bool? isSubmitting,
    String? errorMessage,
    bool? isSuccess,
  }) {
    return ParentProfileEditState(
      isSubmitting: isSubmitting ?? this.isSubmitting,
      errorMessage: errorMessage,
      isSuccess: isSuccess ?? this.isSuccess,
    );
  }
}

class ParentProfileEditNotifier extends StateNotifier<ParentProfileEditState> {
  final Ref _ref;

  ParentProfileEditNotifier(this._ref) : super(const ParentProfileEditState());

  Future<void> updateProfile(
      {required String name, required String email}) async {
    state = const ParentProfileEditState(isSubmitting: true);

    final sessionNotifier = _ref.read(parentAuthSessionProvider.notifier);
    final previousUser = sessionNotifier.state.parentUser;

    // Apply Optimistic Update
    if (previousUser != null) {
      final optimisticUser = previousUser.copyWith(name: name, email: email);
      sessionNotifier.updateUser(optimisticUser);
    }

    try {
      final dataSource = _ref.read(parentRemoteDataSourceProvider);
      final updatedProfile = await dataSource.updateParentProfile(name, email);

      // Confirm with API data
      if (previousUser != null) {
        final confirmedUser = previousUser.copyWith(
          name: updatedProfile.name,
          email: updatedProfile.email,
          avatar: updatedProfile.avatar,
          avatarUrl: updatedProfile.avatarUrl,
        );
        sessionNotifier.updateUser(confirmedUser);
      }

      // Explicit Invalidation Strategy
      _ref.invalidate(parentProfileProvider);

      state = const ParentProfileEditState(isSuccess: true);
    } catch (e) {
      // Rollback on failure
      if (previousUser != null) {
        sessionNotifier.updateUser(previousUser);
      }
      state = ParentProfileEditState(
          errorMessage: e.toString().replaceAll('ApiException: ', ''));
    }
  }

  Future<void> uploadAvatar(String filePath) async {
    state = const ParentProfileEditState(isSubmitting: true);

    try {
      final dataSource = _ref.read(parentRemoteDataSourceProvider);
      final result = await dataSource.uploadParentAvatar(filePath);

      final avatar = result['avatar'] as String?;
      final avatarUrl = result['avatarUrl'] as String?;

      // Sync auth session state
      final sessionNotifier = _ref.read(parentAuthSessionProvider.notifier);
      final currentUser = sessionNotifier.state.parentUser;
      if (currentUser != null && avatarUrl != null) {
        final confirmedUser = currentUser.copyWith(
          avatar: avatar,
          avatarUrl: avatarUrl,
        );
        sessionNotifier.updateUser(confirmedUser);
      }

      // Invalidate parentProfileProvider
      _ref.invalidate(parentProfileProvider);

      state = const ParentProfileEditState(isSuccess: true);
    } catch (e) {
      state = ParentProfileEditState(
          errorMessage: e.toString().replaceAll('ApiException: ', ''));
    }
  }

  Future<void> deleteAvatar() async {
    state = const ParentProfileEditState(isSubmitting: true);

    try {
      final dataSource = _ref.read(parentRemoteDataSourceProvider);
      await dataSource.deleteParentAvatar();

      // Sync auth session state
      final sessionNotifier = _ref.read(parentAuthSessionProvider.notifier);
      final currentUser = sessionNotifier.state.parentUser;
      if (currentUser != null) {
        final confirmedUser = currentUser.copyWith(
          clearAvatar: true,
        );
        sessionNotifier.updateUser(confirmedUser);
      }

      // Invalidate parentProfileProvider
      _ref.invalidate(parentProfileProvider);

      state = const ParentProfileEditState(isSuccess: true);
    } catch (e) {
      state = ParentProfileEditState(
          errorMessage: e.toString().replaceAll('ApiException: ', ''));
    }
  }
}

final parentProfileEditProvider = StateNotifierProvider.autoDispose<
    ParentProfileEditNotifier, ParentProfileEditState>((ref) {
  return ParentProfileEditNotifier(ref);
});

// Fee Overview aggregation provider
final parentFeesOverviewProvider =
    FutureProvider.autoDispose<Map<String, dynamic>>((ref) async {
  final session = ref.watch(parentAuthSessionProvider);
  if (session == null || session.children.isEmpty) {
    return {
      'totalPaid': 0.0,
      'pendingAmount': 0.0,
      'overdueAmount': 0.0,
      'childSummaries': <Map<String, dynamic>>[],
    };
  }

  double totalPaid = 0;
  double pendingAmount = 0;
  double overdueAmount = 0;
  final childSummaries = <Map<String, dynamic>>[];

  for (final child in session.children) {
    try {
      final feeSummary = await ref.watch(childFeesProvider(child.id).future);
      totalPaid += feeSummary.paidAmount;
      pendingAmount += feeSummary.pendingAmount;
      overdueAmount += feeSummary.overdueAmount;

      String overallStatus = 'paid';
      if (feeSummary.overdueAmount > 0) {
        overallStatus = 'overdue';
      } else if (feeSummary.pendingAmount > 0) {
        overallStatus = 'pending';
      }

      childSummaries.add({
        'childId': child.id,
        'childName': child.name,
        'pendingAmount': feeSummary.pendingAmount,
        'overdueAmount': feeSummary.overdueAmount,
        'overallStatus': overallStatus,
      });
    } catch (_) {
      childSummaries.add({
        'childId': child.id,
        'childName': child.name,
        'pendingAmount': 0.0,
        'overdueAmount': 0.0,
        'overallStatus': 'paid',
      });
    }
  }

  return {
    'totalPaid': totalPaid,
    'pendingAmount': pendingAmount,
    'overdueAmount': overdueAmount,
    'childSummaries': childSummaries,
  };
});

// Single invoice representation wrapper with child context
class ParentInvoiceWithChild {
  final ChildFeeTermModel invoice;
  final String childName;
  final int childId;

  const ParentInvoiceWithChild({
    required this.invoice,
    required this.childName,
    required this.childId,
  });
}

// Flat invoices list across all children sorted descending by due date
final parentInvoicesProvider =
    FutureProvider.autoDispose<List<ParentInvoiceWithChild>>((ref) async {
  final session = ref.watch(parentAuthSessionProvider);
  if (session == null || session.children.isEmpty) {
    return const [];
  }

  final allInvoices = <ParentInvoiceWithChild>[];

  for (final child in session.children) {
    try {
      final feeSummary = await ref.watch(childFeesProvider(child.id).future);
      for (final termFee in feeSummary.fees) {
        allInvoices.add(ParentInvoiceWithChild(
          invoice: termFee,
          childName: child.name,
          childId: child.id,
        ));
      }
    } catch (_) {}
  }

  allInvoices.sort((a, b) {
    final dateA = DateTime.tryParse(a.invoice.dueDate) ?? DateTime(1970);
    final dateB = DateTime.tryParse(b.invoice.dueDate) ?? DateTime(1970);
    return dateB.compareTo(dateA);
  });

  return allInvoices;
});

// Status filter for fees
final feeStatusFilterProvider =
    StateProvider.autoDispose<String>((ref) => 'All');

// Filtered invoices provider
final filteredParentInvoicesProvider =
    Provider.autoDispose<AsyncValue<List<ParentInvoiceWithChild>>>((ref) {
  final invoicesAsync = ref.watch(parentInvoicesProvider);
  final filter = ref.watch(feeStatusFilterProvider);

  return invoicesAsync.whenData((list) {
    if (filter == 'All') return list;
    final lowercaseFilter = filter.toLowerCase();
    return list
        .where((item) => item.invoice.status.toLowerCase() == lowercaseFilter)
        .toList();
  });
});

// Filter category for notifications ('All', 'Attendance', 'Behaviour', 'Fees', 'Performance')
final notificationFilterProvider =
    StateProvider.autoDispose<String>((ref) => 'All');

// Filtered notifications provider mapping UI categories to backend categories
final filteredNotificationsProvider =
    Provider.autoDispose<AsyncValue<List<ParentNotificationModel>>>((ref) {
  final notificationsAsync = ref.watch(parentNotificationsProvider);
  final filter = ref.watch(notificationFilterProvider);

  return notificationsAsync.whenData((list) {
    if (filter == 'All') return list;

    String mappedCategory = filter.toLowerCase();
    if (mappedCategory == 'performance') {
      mappedCategory = 'underperformer';
    }

    return list
        .where((n) => n.category?.toLowerCase() == mappedCategory)
        .toList();
  });
});
