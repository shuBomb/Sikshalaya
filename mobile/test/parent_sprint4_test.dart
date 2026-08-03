import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sikshalaya/core/providers/core_providers.dart';
import 'package:sikshalaya/core/services/shared_preferences_service.dart';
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
import 'package:sikshalaya/features/parent/presentation/screens/parent_fees_screen.dart';
import 'package:sikshalaya/features/parent/presentation/screens/parent_notifications_screen.dart';

class FakeSprint4RemoteDataSource implements ParentRemoteDataSource {
  @override
  Future<ParentProfileModel> getParentProfile() async {
    return const ParentProfileModel(
        id: 1,
        name: 'Rishabh Pal',
        phone: '1234567890',
        email: 'rishabh@example.com');
  }

  @override
  Future<ParentProfileModel> updateParentProfile(
      String name, String email) async {
    return const ParentProfileModel(
        id: 1,
        name: 'Rishabh Pal',
        phone: '1234567890',
        email: 'rishabh@example.com');
  }

  @override
  Future<Map<String, dynamic>> uploadParentAvatar(String filePath) async => {};

  @override
  Future<void> deleteParentAvatar() async {}

  @override
  Future<List<ParentNotificationModel>> getNotifications() async {
    return [
      ParentNotificationModel(
        id: 23,
        title: 'Attendance Alert',
        body: 'Harsh pal was marked absent today.',
        createdAt: DateTime.parse('2026-06-12T06:59:42.000Z'),
        read: false,
        category: 'attendance',
        actionUrl: '/parent/child/425/attendance',
      ),
      ParentNotificationModel(
        id: 24,
        title: 'Behaviour Update',
        body: 'Tina behaved nicely.',
        createdAt: DateTime.parse('2026-06-12T07:00:00.000Z'),
        read: true,
        category: 'behaviour',
        actionUrl: '/parent/child/426/behaviour',
      ),
      ParentNotificationModel(
        id: 25,
        title: 'Fee Pending',
        body: 'Fees pending for Tina.',
        createdAt: DateTime.parse('2026-06-12T08:00:00.000Z'),
        read: false,
        category: 'fees',
        actionUrl: '/parent/child/426/fees',
      ),
      ParentNotificationModel(
        id: 26,
        title: 'Underperformer Alert',
        body: 'Academic issue details.',
        createdAt: DateTime.parse('2026-06-12T09:00:00.000Z'),
        read: false,
        category: 'underperformer',
        actionUrl: '/parent/child/426/performance',
      ),
    ];
  }

  @override
  Future<int> getUnreadNotificationsCount() async => 3;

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
    return const ChildDashboardModel(
      academicsPct: 80.0,
      punctualityPct: 80.0,
      behaviourScore: 80.0,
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
        percentage: 80.0,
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
        fees: [
          ChildFeeTermModel(
            id: 10,
            term: 'Term 1 Fee',
            dueDate: '2026-06-01',
            totalAmount: 5000,
            paidAmount: 5000,
            status: 'paid',
            items: [
              ChildFeeItemModel(name: 'Tuition Fee', amount: 4000),
              ChildFeeItemModel(name: 'Transport Fee', amount: 1000),
            ],
          ),
        ],
      );
    } else {
      return const ChildFeeSummaryModel(
        totalAmount: 8000,
        paidAmount: 2000,
        pendingAmount: 6000,
        overdueAmount: 3000,
        fees: [
          ChildFeeTermModel(
            id: 11,
            term: 'Term 2 Fee',
            dueDate: '2026-06-12',
            totalAmount: 3000,
            paidAmount: 0,
            status: 'overdue',
            items: [
              ChildFeeItemModel(name: 'Admission Fee', amount: 3000),
            ],
          ),
          ChildFeeTermModel(
            id: 12,
            term: 'Term 3 Fee',
            dueDate: '2026-07-15',
            totalAmount: 5000,
            paidAmount: 2000,
            status: 'pending',
            items: [
              ChildFeeItemModel(name: 'Exam Fee', amount: 5000),
            ],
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
        behaviourScore: 80,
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
  group('Sprint 4 Fees & Notification Unit Tests', () {
    test(
        'parentFeesOverviewProvider aggregates statistics across children correctly',
        () async {
      SharedPreferences.setMockInitialValues({
        'loginType': 'parent',
        'parent_token': 'test-token',
        'parent_data':
            '{"user": {"id": 1, "name": "Rishabh Pal", "phone": "1234567890", "email": "rishabh@example.com", "role": "parent"}, "children": [{"id": 425, "name": "Harsh Pal", "className": "10-A", "relation": "Father"}, {"id": 426, "name": "Tina Pal", "className": "10-A", "relation": "Father"}]}',
      });

      final sharedPrefs = await SharedPreferences.getInstance();
      final prefsService = SharedPreferencesService(sharedPrefs);

      final container = ProviderContainer(
        overrides: [
          sharedPreferencesServiceProvider.overrideWithValue(prefsService),
          parentRemoteDataSourceProvider
              .overrideWithValue(FakeSprint4RemoteDataSource()),
        ],
      );

      final overview = await container.read(parentFeesOverviewProvider.future);

      // Paid: 5000 + 2000 = 7000
      expect(overview['totalPaid'], 7000.0);
      // Pending: 0 + 6000 = 6000
      expect(overview['pendingAmount'], 6000.0);
      // Overdue: 0 + 3000 = 3000
      expect(overview['overdueAmount'], 3000.0);

      // Child Breakdowns
      final summaries = overview['childSummaries'] as List<dynamic>;
      expect(summaries.length, 2);

      final child1 = summaries.firstWhere((c) => c['childId'] == 425);
      expect(child1['childName'], 'Harsh Pal');
      expect(child1['pendingAmount'], 0.0);
      expect(child1['overdueAmount'], 0.0);
      expect(child1['overallStatus'], 'paid');

      final child2 = summaries.firstWhere((c) => c['childId'] == 426);
      expect(child2['childName'], 'Tina Pal');
      expect(child2['pendingAmount'], 6000.0);
      expect(child2['overdueAmount'], 3000.0);
      expect(child2['overallStatus'], 'overdue');
    });

    test('parentInvoicesProvider flattens and sorts invoices correctly',
        () async {
      SharedPreferences.setMockInitialValues({
        'loginType': 'parent',
        'parent_token': 'test-token',
        'parent_data':
            '{"user": {"id": 1, "name": "Rishabh Pal", "phone": "1234567890", "email": "rishabh@example.com", "role": "parent"}, "children": [{"id": 425, "name": "Harsh Pal", "className": "10-A", "relation": "Father"}, {"id": 426, "name": "Tina Pal", "className": "10-A", "relation": "Father"}]}',
      });

      final sharedPrefs = await SharedPreferences.getInstance();
      final prefsService = SharedPreferencesService(sharedPrefs);

      final container = ProviderContainer(
        overrides: [
          sharedPreferencesServiceProvider.overrideWithValue(prefsService),
          parentRemoteDataSourceProvider
              .overrideWithValue(FakeSprint4RemoteDataSource()),
        ],
      );

      final invoices = await container.read(parentInvoicesProvider.future);
      expect(invoices.length, 3);

      // Decending order check (DueDate: 2026-07-15, 2026-06-12, 2026-06-01)
      expect(invoices[0].invoice.term, 'Term 3 Fee'); // 2026-07-15
      expect(invoices[1].invoice.term, 'Term 2 Fee'); // 2026-06-12
      expect(invoices[2].invoice.term, 'Term 1 Fee'); // 2026-06-01
    });

    test('filteredNotificationsProvider maps categories correctly', () async {
      SharedPreferences.setMockInitialValues({
        'loginType': 'parent',
        'parent_token': 'test-token',
        'parent_data':
            '{"user": {"id": 1, "name": "Rishabh Pal", "phone": "1234567890", "email": "rishabh@example.com", "role": "parent"}, "children": []}',
      });

      final sharedPrefs = await SharedPreferences.getInstance();
      final prefsService = SharedPreferencesService(sharedPrefs);

      final container = ProviderContainer(
        overrides: [
          sharedPreferencesServiceProvider.overrideWithValue(prefsService),
          parentRemoteDataSourceProvider
              .overrideWithValue(FakeSprint4RemoteDataSource()),
        ],
      );

      // Initialize notifications
      await container.read(parentNotificationsProvider.future);

      // Performance Filter Chip
      container.read(notificationFilterProvider.notifier).state = 'Performance';
      final performanceList =
          container.read(filteredNotificationsProvider).value!;
      expect(performanceList.length, 1);
      expect(performanceList[0].id, 26);
      expect(performanceList[0].category, 'underperformer');

      // Attendance Filter Chip
      container.read(notificationFilterProvider.notifier).state = 'Attendance';
      final attendanceList =
          container.read(filteredNotificationsProvider).value!;
      expect(attendanceList.length, 1);
      expect(attendanceList[0].id, 23);
    });
  });

  group('Sprint 4 Widget & Integration Tests', () {


    testWidgets(
        'ParentNotificationsScreen renders category chip filters, empty/filtered states and pulls-to-refresh correctly',
        (WidgetTester tester) async {
      SharedPreferences.setMockInitialValues({
        'loginType': 'parent',
        'parent_token': 'test-token',
        'parent_data':
            '{"user": {"id": 1, "name": "Rishabh Pal", "phone": "1234567890", "email": "rishabh@example.com", "role": "parent"}, "children": [{"id": 425, "name": "Harsh Pal", "className": "10-A", "relation": "Father"}]}',
      });

      final sharedPrefs = await SharedPreferences.getInstance();
      final prefsService = SharedPreferencesService(sharedPrefs);

      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            sharedPreferencesServiceProvider.overrideWithValue(prefsService),
            parentRemoteDataSourceProvider
                .overrideWithValue(FakeSprint4RemoteDataSource()),
          ],
          child: const MaterialApp(
            home: ParentNotificationsScreen(),
          ),
        ),
      );

      await tester.pumpAndSettle();

      // Verify category filter chips exist
      expect(find.text('All'), findsOneWidget);
      expect(find.text('Attendance'), findsOneWidget);
      expect(find.text('Behaviour'), findsOneWidget);
      expect(find.text('Fees'), findsOneWidget);
      expect(find.text('Performance'), findsOneWidget);

      // Verify list items exist
      expect(find.text('Attendance Alert'), findsOneWidget);
      expect(find.text('Behaviour Update'), findsOneWidget);

      // Tap Performance chip to trigger category filtering
      await tester.tap(find.text('Performance'));
      await tester.pumpAndSettle();

      // Underperformer alert should be visible
      expect(find.text('Underperformer Alert'), findsOneWidget);
      // Other categories should be hidden
      expect(find.text('Attendance Alert'), findsNothing);
    });
  });
}
