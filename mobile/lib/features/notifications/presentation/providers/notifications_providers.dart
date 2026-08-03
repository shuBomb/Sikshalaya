import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/providers/core_providers.dart';
import '../../../../core/services/shared_preferences_service.dart';
import '../../data/datasources/notifications_remote_data_source.dart';
import '../../data/repositories/notifications_repository_impl.dart';
import '../../domain/repositories/notifications_repository.dart';
import '../../data/models/app_notification_model.dart';
import '../../data/models/notification_sync_service.dart';

final notificationsRemoteDataSourceProvider = Provider<NotificationsRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return NotificationsRemoteDataSource(apiClient);
});

final notificationsRepositoryProvider = Provider<NotificationsRepository>((ref) {
  final remoteDS = ref.watch(notificationsRemoteDataSourceProvider);
  return NotificationsRepositoryImpl(remoteDS);
});

class NotificationsNotifier extends AsyncNotifier<List<AppNotification>> {
  @override
  Future<List<AppNotification>> build() async {
    final repository = ref.watch(notificationsRepositoryProvider);
    final cache = ref.watch(sharedPreferencesServiceProvider);

    // 1. Try loading from cache
    final cacheData = NotificationSyncService.loadFromCache(isParent: false, cache: cache);
    if (cacheData != null) {
      if (!NotificationSyncService.isCacheExpired(cacheData)) {
        _backgroundFetch(repository, cache);
        return cacheData.items;
      }
    }

    // 2. Force fresh fetch if cache is empty or expired
    return _fetchFresh(repository, cache);
  }

  Future<List<AppNotification>> _fetchFresh(
    NotificationsRepository repository,
    SharedPreferencesService cache,
  ) async {
    try {
      final items = await NotificationSyncService.fetchAndMerge(
        fetchNotifications: () async {
          final res = await repository.getNotifications();
          return res.fold((f) => throw Exception(f.toString()), (list) => list);
        },
        fetchNotices: () async {
          final res = await repository.getNotices();
          return res.fold((f) => throw Exception(f.toString()), (list) => list);
        },
        isParent: false,
        cache: cache,
      );
      return items;
    } catch (e) {
      final cacheData = NotificationSyncService.loadFromCache(isParent: false, cache: cache);
      if (cacheData != null) {
        return cacheData.items;
      }
      rethrow;
    }
  }

  Future<void> _backgroundFetch(
    NotificationsRepository repository,
    SharedPreferencesService cache,
  ) async {
    try {
      final items = await _fetchFresh(repository, cache);
      state = AsyncValue.data(items);
    } catch (_) {}
  }

  Future<void> markAsRead(AppNotification item) async {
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
    final previousCount = ref.read(teacherUnreadCountProvider).value;
    if (previousCount != null && previousCount > 0) {
      ref.read(teacherUnreadCountProvider.notifier).updateCount(previousCount - 1);
    }

    try {
      final repository = ref.read(notificationsRepositoryProvider);
      final cache = ref.read(sharedPreferencesServiceProvider);

      await NotificationSyncService.markAsRead(
        item: item,
        apiCall: () async {
          final res = item.type == 'notice'
              ? await repository.markNoticeAsRead(item.id)
              : await repository.markNotificationAsRead(item.id);
          res.fold((f) => throw Exception(f.toString()), (_) {});
        },
        currentItems: previousList,
        isParent: false,
        cache: cache,
      );
    } catch (e) {
      // 3. Rollback on failure
      state = AsyncValue.data(previousList);
      if (previousCount != null) {
        ref.read(teacherUnreadCountProvider.notifier).updateCount(previousCount);
      }
      rethrow;
    }
  }

  Future<void> markAllAsRead() async {
    final previousList = state.value;
    if (previousList == null) return;

    // 1. Optimistic list update
    final updatedList = previousList.map((n) => n.copyWith(isRead: true)).toList();
    state = AsyncValue.data(updatedList);

    // 2. Optimistic count update
    final previousCount = ref.read(teacherUnreadCountProvider).value;
    ref.read(teacherUnreadCountProvider.notifier).clear();

    try {
      final repository = ref.read(notificationsRepositoryProvider);
      final cache = ref.read(sharedPreferencesServiceProvider);

      await NotificationSyncService.markAllAsRead(
        currentItems: previousList,
        markNotificationsApi: () async {
          final res = await repository.markAllNotificationsAsRead();
          res.fold((f) => throw Exception(f.toString()), (_) {});
        },
        markNoticesApi: () async {
          final res = await repository.markAllNoticesAsRead();
          res.fold((f) => throw Exception(f.toString()), (_) {});
        },
        isParent: false,
        cache: cache,
      );
    } catch (e) {
      // 3. Rollback on failure
      state = AsyncValue.data(previousList);
      if (previousCount != null) {
        ref.read(teacherUnreadCountProvider.notifier).updateCount(previousCount);
      }
      rethrow;
    }
  }
}

final notificationsProvider = AsyncNotifierProvider<NotificationsNotifier, List<AppNotification>>(() {
  return NotificationsNotifier();
});

class TeacherUnreadCountNotifier extends AsyncNotifier<int> {
  @override
  Future<int> build() async {
    final repository = ref.watch(notificationsRepositoryProvider);
    final cache = ref.watch(sharedPreferencesServiceProvider);

    final cachedCount = cache.getTeacherUnreadCountCache();
    if (cachedCount != null) {
      final cacheData = NotificationSyncService.loadFromCache(isParent: false, cache: cache);
      if (cacheData != null && !NotificationSyncService.isCacheExpired(cacheData)) {
        return cachedCount;
      }
    }

    try {
      final res = await repository.getUnreadNotificationsCount();
      final count = res.fold((f) => throw Exception(f.toString()), (c) => c);
      await cache.setTeacherUnreadCountCache(count);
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
    cache.setTeacherUnreadCountCache(count);
  }

  void clear() {
    updateCount(0);
  }
}

final teacherUnreadCountProvider = AsyncNotifierProvider<TeacherUnreadCountNotifier, int>(() {
  return TeacherUnreadCountNotifier();
});
