import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sikshalaya/core/config/routes/app_routes.dart';
import 'package:sikshalaya/core/providers/core_providers.dart';
import 'package:sikshalaya/core/services/shared_preferences_service.dart';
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
import 'package:sikshalaya/features/parent/presentation/widgets/parent_notification_tile.dart';
import 'package:sikshalaya/features/parent/presentation/widgets/parent_stat_card.dart';
import 'package:sikshalaya/features/parent/presentation/screens/child_details/child_details_screen.dart';

class FakeParentRemoteDataSource implements ParentRemoteDataSource {
  @override
  Future<ParentProfileModel> getParentProfile() async {
    return const ParentProfileModel(
      id: 1,
      name: 'Rishabh Pal',
      phone: '1234567890',
      email: 'rishabh@example.com',
      avatarUrl: null,
    );
  }

  @override
  Future<List<ParentNotificationModel>> getNotifications() async {
    return [
      ParentNotificationModel(
        id: 1,
        title: 'School Holiday Alert',
        body: 'Tomorrow is a national holiday. School will remain closed.',
        createdAt: DateTime.parse('2026-06-15T12:00:00.000Z'),
        read: false,
        category: 'attendance',
      )
    ];
  }

  @override
  Future<int> getUnreadNotificationsCount() async {
    return 1;
  }

  @override
  Future<ChildProfileModel> getChildProfile(int studentId) async {
    return const ChildProfileModel(
      id: 425,
      name: 'Harsh Pal',
      admissionNo: 'ADM-001',
      gender: 'Male',
      schoolId: 8,
      classId: 1,
      section: 'A',
      schoolName: 'St. Pauls',
      schoolCity: 'Patepur',
      className: '10-A',
      relation: 'Father',
    );
  }

  @override
  Future<ChildDashboardModel> getChildDashboard(int studentId) async {
    return const ChildDashboardModel(
      academicsPct: 84.50,
      punctualityPct: 92.30,
      behaviourScore: 95.00,
      isUnderperformer: false,
      underperformerDims: [],
      recentNotices: [],
      recentAssessments: [],
    );
  }

  @override
  Future<ChildAttendanceSummaryModel> getChildAttendance(int studentId,
      {String? startDate, String? endDate}) async {
    return const ChildAttendanceSummaryModel(
      percentage: 92.30,
      total: 20,
      present: 18,
      absent: 2,
      late: 0,
      history: [],
    );
  }

  @override
  Future<ChildFeeSummaryModel> getChildFees(int studentId) async {
    return const ChildFeeSummaryModel(
      totalAmount: 5000,
      paidAmount: 3000,
      pendingAmount: 2000,
      overdueAmount: 0,
      fees: [],
    );
  }

  @override
  Future<List<ChildAssessmentDetailModel>> getChildAssessments(
      int studentId) async {
    return [];
  }

  @override
  Future<ChildBehaviourSummaryModel> getChildBehaviour(int studentId) async {
    return const ChildBehaviourSummaryModel(
      behaviourScore: 95.00,
      positiveCount: 0,
      negativeCount: 0,
      totalWeightDelta: 0.0,
      logs: [],
    );
  }

  @override
  Future<ParentProfileModel> updateParentProfile(
      String name, String email) async {
    return const ParentProfileModel(
      id: 1,
      name: 'Rishabh Pal',
      phone: '1234567890',
      email: 'rishabh@example.com',
      avatarUrl: null,
    );
  }

  @override
  Future<Map<String, dynamic>> uploadParentAvatar(String filePath) async {
    return {};
  }

  @override
  Future<void> deleteParentAvatar() async {}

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
  testWidgets('Parent navigation shell and screen loading test',
      (WidgetTester tester) async {
    // 1. Mock shared preferences for parent login state
    SharedPreferences.setMockInitialValues({
      'loginType': 'parent',
      'parent_token': 'test-parent-token',
      'parent_data':
          '{"user": {"name": "Rishabh Pal", "phone": "1234567890", "email": "rishabh@example.com"}, "children": [{"id": 425, "name": "Harsh Pal", "className": "10-A", "relation": "Father", "schoolName": "St. Pauls"}]}',
    });

    final sharedPrefs = await SharedPreferences.getInstance();
    final prefsService = SharedPreferencesService(sharedPrefs);

    // 2. Pump the widget tree with ProviderScope overriding datasources, providers, and sharedPrefs
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          sharedPreferencesServiceProvider.overrideWithValue(prefsService),
          parentRemoteDataSourceProvider
              .overrideWithValue(FakeParentRemoteDataSource()),
          refreshSessionProvider.overrideWith((ref) async {
            return const ParentUserModel(
              id: 1,
              name: 'Rishabh Pal',
              email: 'rishabh@example.com',
              phone: '1234567890',
              role: 'parent',
            );
          }),
        ],
        child: MaterialApp.router(
          routerConfig: AppRouter.router,
        ),
      ),
    );

    // Settle splash redirection
    await tester.pumpAndSettle();

    // Navigate to parent home
    AppRouter.router.go('/parent/home');
    await tester.pumpAndSettle();

    // Verify initial route is /parent/home
    expect(AppRouter.router.location, '/parent/home');

    // Verify home screen greeting and widgets are visible
    expect(find.text('Rishabh Pal'), findsOneWidget);

    // Check children section header and stat card label
    expect(find.text('My Children'), findsOneWidget);
    expect(find.byType(ParentChildCard), findsOneWidget);
    expect(find.text('Harsh Pal'), findsOneWidget);

    // Check stats cards are present (including live stats average instead of --)
    expect(find.byType(ParentStatCard), findsNWidgets(3));
    expect(find.text('Attendance'), findsNWidgets(2));
    expect(find.text('Academic Performance'), findsOneWidget);
    expect(find.text('Behaviour Score'), findsOneWidget);

    // Check recent notification tile is present
    expect(find.byType(ParentNotificationTile), findsOneWidget);
    expect(find.text('School Holiday Alert'), findsOneWidget);

    // 3. Test navigation to Fees Tab
    AppRouter.router.go('/parent/fees');
    await tester.pumpAndSettle();
    expect(AppRouter.router.location, '/parent/fees');
    expect(find.text('Finance Hub'), findsWidgets);

    // 4. Test navigation to Notifications Tab
    AppRouter.router.go('/parent/notifications');
    await tester.pumpAndSettle();
    expect(AppRouter.router.location, '/parent/notifications');
    expect(find.text('School Holiday Alert'), findsOneWidget);

    // 5. Test navigation to Profile Tab
    AppRouter.router.go('/parent/profile');
    await tester.pumpAndSettle();
    expect(AppRouter.router.location, '/parent/profile');
    expect(find.text('Parent / Guardian Account'), findsOneWidget);
    expect(find.text('Logout'), findsOneWidget);

    // 6. Test navigation to Child Details Route
    AppRouter.router.go('/parent/child/425');
    await tester.pumpAndSettle();
    expect(AppRouter.router.location, '/parent/child/425');

    // Verify Child Details tab screen renders the child info and tabs
    expect(find.byType(ChildDetailsScreen), findsOneWidget);
    expect(find.text('Overview'), findsWidgets);
    expect(find.text('Attendance'), findsWidgets);
    expect(find.text('Academics'), findsWidgets);
    expect(find.text('Behaviour'), findsWidgets);
    expect(find.text('Fees'), findsWidgets);
  });
}
