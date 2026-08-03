import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sikshalaya/core/providers/core_providers.dart';
import 'package:sikshalaya/core/services/shared_preferences_service.dart';
import 'package:sikshalaya/features/auth/data/models/child_model.dart';
import 'package:sikshalaya/features/auth/data/models/parent_user_model.dart';
import 'package:sikshalaya/features/auth/presentation/providers/parent_providers.dart';
import 'package:sikshalaya/features/parent/data/datasources/parent_remote_data_source.dart';
import 'package:sikshalaya/features/parent/data/models/child_assessment_detail_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_attendance_summary_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_behaviour_summary_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_dashboard_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_fee_summary_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_profile_model.dart';
import 'package:sikshalaya/features/parent/data/models/parent_notification_model.dart';
import 'package:sikshalaya/features/parent/data/models/parent_profile_model.dart';
import 'package:sikshalaya/features/parent/presentation/providers/parent_providers.dart';
import 'package:sikshalaya/features/parent/presentation/widgets/parent_child_card.dart';

class FakeSprint3RemoteDataSource implements ParentRemoteDataSource {
  ParentProfileModel currentProfile = const ParentProfileModel(
    id: 1,
    name: 'Rishabh Pal',
    phone: '1234567890',
    email: 'rishabh@example.com',
    avatarUrl: null,
  );

  bool updateProfileCalled = false;
  bool uploadAvatarCalled = false;
  bool deleteAvatarCalled = false;

  @override
  Future<ParentProfileModel> getParentProfile() async {
    return currentProfile;
  }

  @override
  Future<ParentProfileModel> updateParentProfile(
      String name, String email) async {
    updateProfileCalled = true;
    currentProfile = currentProfile.copyWith(name: name, email: email);
    return currentProfile;
  }

  @override
  Future<Map<String, dynamic>> uploadParentAvatar(String filePath) async {
    uploadAvatarCalled = true;
    currentProfile = currentProfile.copyWith(
      avatar: 'avatar_new.png',
      avatarUrl: 'https://example.com/avatar_new.png',
    );
    return {
      'success': true,
      'avatar': 'avatar_new.png',
      'avatarUrl': 'https://example.com/avatar_new.png',
    };
  }

  @override
  Future<void> deleteParentAvatar() async {
    deleteAvatarCalled = true;
    currentProfile = currentProfile.copyWith(avatar: null, avatarUrl: null);
  }

  @override
  Future<List<ParentNotificationModel>> getNotifications() async {
    return [
      ParentNotificationModel(
        id: 1,
        title: 'Fee Paid',
        body: 'Fees for term 1 paid.',
        createdAt: DateTime.parse('2026-06-15T12:00:00.000Z'),
        read: true,
        category: 'fees',
      ),
      ParentNotificationModel(
        id: 2,
        title: 'Absent Alert',
        body: 'Child was absent today.',
        createdAt: DateTime.parse('2026-06-15T11:00:00.000Z'),
        read: false,
        category: 'attendance',
      ),
      ParentNotificationModel(
        id: 3,
        title: 'Good Behavior',
        body: 'Child behaved well today.',
        createdAt: DateTime.parse('2026-06-15T10:00:00.000Z'),
        read: false,
        category: 'behaviour',
      ),
    ];
  }

  @override
  Future<int> getUnreadNotificationsCount() async {
    return 2;
  }

  @override
  Future<ChildProfileModel> getChildProfile(int studentId) async {
    return ChildProfileModel(
      id: studentId,
      name: studentId == 425 ? 'Harsh Pal' : 'Tina Pal',
      className: '10-A',
      relation: 'Father',
      admissionNo: 'ADM-001',
      gender: 'Male',
      schoolId: 1,
      classId: 1,
      section: 'A',
      schoolName: 'Sikshalaya School',
      schoolCity: 'Patepur',
    );
  }

  @override
  Future<ChildDashboardModel> getChildDashboard(int studentId) async {
    if (studentId == 425) {
      return const ChildDashboardModel(
        academicsPct: 90.0,
        punctualityPct: 80.0,
        behaviourScore: 95.0,
        isUnderperformer: false,
        underperformerDims: [],
        recentNotices: [],
        recentAssessments: [],
      );
    } else {
      return const ChildDashboardModel(
        academicsPct: 80.0,
        punctualityPct: 70.0,
        behaviourScore: 85.0,
        isUnderperformer: true,
        underperformerDims: ['attendance'],
        recentNotices: [],
        recentAssessments: [],
      );
    }
  }

  @override
  Future<ChildAttendanceSummaryModel> getChildAttendance(int studentId,
      {String? startDate, String? endDate}) async {
    return const ChildAttendanceSummaryModel(
        percentage: 85.0,
        total: 10,
        present: 8,
        absent: 2,
        late: 0,
        history: []);
  }

  @override
  Future<ChildFeeSummaryModel> getChildFees(int studentId) async {
    if (studentId == 425) {
      return const ChildFeeSummaryModel(
        totalAmount: 5000,
        paidAmount: 5000,
        pendingAmount: 0,
        overdueAmount: 0,
        fees: [],
      );
    } else {
      return const ChildFeeSummaryModel(
        totalAmount: 5000,
        paidAmount: 2000,
        pendingAmount: 3000,
        overdueAmount: 3000,
        fees: [
          ChildFeeTermModel(
            id: 1,
            term: 'Term 2 Fee',
            dueDate: '2026-06-10',
            totalAmount: 3000.0,
            paidAmount: 0.0,
            status: 'overdue',
            items: [],
          ),
        ],
      );
    }
  }

  @override
  Future<List<ChildAssessmentDetailModel>> getChildAssessments(
          int studentId) async =>
      [];

  @override
  Future<ChildBehaviourSummaryModel> getChildBehaviour(int studentId) async {
    return const ChildBehaviourSummaryModel(
        behaviourScore: 90,
        positiveCount: 0,
        negativeCount: 0,
        totalWeightDelta: 0,
        logs: []);
  }

  @override
  Future<List<ParentNotificationModel>> getNotices() async => [];

  @override
  Future<void> markNoticeAsRead(String id) async {}

  @override
  Future<void> markAllNoticesAsRead() async {}

  @override
  Future<void> markNotificationAsRead(String id) async {}

  @override
  Future<void> markAllNotificationsAsRead() async {}
}

void main() {
  group('Sprint 3 Unit Tests', () {
    test('parentDashboardOverviewProvider aggregates statistics correctly',
        () async {
      SharedPreferences.setMockInitialValues({
        'loginType': 'parent',
        'parent_token': 'test-parent-token',
        'parent_data':
            '{"user": {"id": 1, "name": "Rishabh Pal", "phone": "1234567890", "email": "rishabh@example.com", "role": "parent"}, "children": [{"id": 425, "name": "Harsh Pal", "className": "10-A", "relation": "Father"}, {"id": 426, "name": "Tina Pal", "className": "10-A", "relation": "Father"}]}',
      });

      final sharedPrefs = await SharedPreferences.getInstance();
      final prefsService = SharedPreferencesService(sharedPrefs);

      final container = ProviderContainer(
        overrides: [
          sharedPreferencesServiceProvider.overrideWithValue(prefsService),
          parentRemoteDataSourceProvider
              .overrideWithValue(FakeSprint3RemoteDataSource()),
        ],
      );

      final overview =
          await container.read(parentDashboardOverviewProvider.future);

      // Attendance avg: (80 + 70) / 2 = 75
      expect(overview['attendance'], 75.0);
      // Performance avg: (90 + 80) / 2 = 85
      expect(overview['performance'], 85.0);
      // Behaviour avg: (95 + 85) / 2 = 90
      expect(overview['behaviour'], 90.0);
      // Fees: 3000 pending + 3000 overdue = 6000
      expect(overview['totalPendingAmount'], 6000.0);
      // Overdue: 0 from 425, 1 overdue from 426 = 1 overdue count
      expect(overview['overdueCount'], 1);
    });

    test('ParentProfileEditNotifier updates profile and invalidates cache',
        () async {
      SharedPreferences.setMockInitialValues({
        'loginType': 'parent',
        'parent_token': 'test-parent-token',
        'parent_data':
            '{"user": {"id": 1, "name": "Rishabh Pal", "phone": "1234567890", "email": "rishabh@example.com", "role": "parent"}, "children": []}',
      });

      final sharedPrefs = await SharedPreferences.getInstance();
      final prefsService = SharedPreferencesService(sharedPrefs);

      final fakeDataSource = FakeSprint3RemoteDataSource();
      final container = ProviderContainer(
        overrides: [
          sharedPreferencesServiceProvider.overrideWithValue(prefsService),
          parentRemoteDataSourceProvider.overrideWithValue(fakeDataSource),
        ],
      );

      // Trigger initialization
      container.read(parentAuthSessionProvider);

      final notifier = container.read(parentProfileEditProvider.notifier);
      await notifier.updateProfile(
          name: 'Updated Rishabh', email: 'updated@example.com');

      expect(fakeDataSource.updateProfileCalled, true);
      expect(container.read(parentAuthSessionProvider).parentUser?.name,
          'Updated Rishabh');
      expect(container.read(parentAuthSessionProvider).parentUser?.email,
          'updated@example.com');
    });

    test('ParentProfileEditNotifier avatar upload/delete flows', () async {
      SharedPreferences.setMockInitialValues({
        'loginType': 'parent',
        'parent_token': 'test-parent-token',
        'parent_data':
            '{"user": {"id": 1, "name": "Rishabh Pal", "phone": "1234567890", "email": "rishabh@example.com", "role": "parent"}, "children": []}',
      });

      final sharedPrefs = await SharedPreferences.getInstance();
      final prefsService = SharedPreferencesService(sharedPrefs);

      final fakeDataSource = FakeSprint3RemoteDataSource();
      final container = ProviderContainer(
        overrides: [
          sharedPreferencesServiceProvider.overrideWithValue(prefsService),
          parentRemoteDataSourceProvider.overrideWithValue(fakeDataSource),
        ],
      );

      // Trigger initialization
      container.read(parentAuthSessionProvider);

      final notifier = container.read(parentProfileEditProvider.notifier);

      // Upload avatar
      await notifier.uploadAvatar('/dummy/path/to/avatar.png');
      expect(fakeDataSource.uploadAvatarCalled, true);
      expect(container.read(parentAuthSessionProvider).parentUser?.avatarUrl,
          'https://example.com/avatar_new.png');

      // Delete avatar
      await notifier.deleteAvatar();
      expect(fakeDataSource.deleteAvatarCalled, true);
      expect(container.read(parentAuthSessionProvider).parentUser?.avatarUrl,
          null);
    });
  });

  group('Sprint 3 Widget Tests', () {
    testWidgets('ParentChildCard renders statistics correctly',
        (WidgetTester tester) async {
      final fakeDataSource = FakeSprint3RemoteDataSource();
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            parentRemoteDataSourceProvider.overrideWithValue(fakeDataSource),
          ],
          child: MaterialApp(
            home: Scaffold(
              body: ParentChildCard(
                childId: 425,
                name: 'Harsh Pal',
                className: '10-A',
                relation: 'Father',
                onChildTap: (_) {},
              ),
            ),
          ),
        ),
      );

      await tester.pumpAndSettle();

      // Check text widgets
      expect(find.text('Harsh Pal'), findsOneWidget);
      expect(find.text('10-A · Father'), findsOneWidget);
      expect(find.text('80%'), findsOneWidget); // Attendance
      expect(find.text('90%'), findsOneWidget); // Academics
      expect(find.text('95 (Exc.)'), findsOneWidget); // Behaviour
    });
  });
}
