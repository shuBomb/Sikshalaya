import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sikshalaya/core/providers/core_providers.dart';
import 'package:sikshalaya/core/services/shared_preferences_service.dart';
import 'package:sikshalaya/features/parent/data/models/child_assessment_detail_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_attendance_summary_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_behaviour_summary_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_dashboard_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_fee_summary_model.dart';
import 'package:sikshalaya/features/parent/data/models/child_profile_model.dart';
import 'package:sikshalaya/features/parent/data/models/parent_notification_model.dart';
import 'package:sikshalaya/features/parent/data/models/parent_profile_model.dart';
import 'package:sikshalaya/features/parent/presentation/providers/parent_providers.dart';

void main() {
  group('Parent Domain Models Tests', () {
    test('ParentProfileModel parsing and serialization', () {
      final json = {
        'id': 101,
        'name': 'Rishabh Pal',
        'email': 'rishabh@example.com',
        'phone': '1234567890',
        'avatar': 'avatar_img.png',
        'avatarUrl': 'https://example.com/avatar.png',
      };

      final model = ParentProfileModel.fromJson(json);

      expect(model.id, 101);
      expect(model.name, 'Rishabh Pal');
      expect(model.email, 'rishabh@example.com');
      expect(model.phone, '1234567890');
      expect(model.avatar, 'avatar_img.png');
      expect(model.avatarUrl, 'https://example.com/avatar.png');

      final serialized = model.toJson();
      expect(serialized['id'], 101);
      expect(serialized['name'], 'Rishabh Pal');
      expect(serialized['email'], 'rishabh@example.com');
      expect(serialized['phone'], '1234567890');
      expect(serialized['avatar'], 'avatar_img.png');
      expect(serialized['avatarUrl'], 'https://example.com/avatar.png');
    });

    test('ParentNotificationModel future-proof properties parsing', () {
      final json = {
        'id': 202,
        'title': 'School Fees Pending',
        'body': 'Term 2 fees are due.',
        'category': 'billing',
        'priority': 'high',
        'actionUrl': '/parent/fees',
        'read': true,
        'createdAt': '2026-06-15T12:00:00.000Z',
      };

      final model = ParentNotificationModel.fromJson(json);

      expect(model.id, 202);
      expect(model.title, 'School Fees Pending');
      expect(model.body, 'Term 2 fees are due.');
      expect(model.category, 'billing');
      expect(model.priority, 'high');
      expect(model.actionUrl, '/parent/fees');
      expect(model.read, true);
      expect(model.createdAt, DateTime.parse('2026-06-15T12:00:00.000Z'));

      final serialized = model.toJson();
      expect(serialized['id'], 202);
      expect(serialized['title'], 'School Fees Pending');
      expect(serialized['body'], 'Term 2 fees are due.');
      expect(serialized['category'], 'billing');
      expect(serialized['priority'], 'high');
      expect(serialized['actionUrl'], '/parent/fees');
      expect(serialized['read'], true);
      expect(serialized['createdAt'], '2026-06-15T12:00:00.000Z');
    });
  });

  group('Child Domain Models Tests', () {
    test('ChildProfileModel parsing from JSON', () {
      final json = {
        'id': 425,
        'name': 'Harsh Pal',
        'admissionNo': 'ADM-001',
        'gender': 'Male',
        'rollNo': 12,
        'relation': 'Father',
        'School': {'name': 'St. Pauls High School', 'city': 'Patepur'},
        'Class': {'name': '10-A', 'section': 'A'},
      };

      final model = ChildProfileModel.fromJson(json);

      expect(model.id, 425);
      expect(model.name, 'Harsh Pal');
      expect(model.className, '10-A');
      expect(model.schoolName, 'St. Pauls High School');
      expect(model.relation, 'Father');
    });

    test('ChildDashboardModel parsing from JSON', () {
      final json = {
        'metrics': {
          'academicsPct': 84.50,
          'punctualityPct': 92.30,
          'behaviourScore': 95.00,
          'isUnderperformer': false,
          'underperformerDims': <String>[],
        },
        'recentNotices': [
          {
            'id': 1,
            'title': 'Test Notice',
            'body': 'This is a test notice body.',
            'priority': 'normal',
            'createdAt': '2026-06-15T12:00:00.000Z'
          }
        ],
        'recentAssessments': [
          {
            'assessmentId': 10,
            'title': 'Quiz 1',
            'subjectId': 2,
            'marksObtained': 15,
            'maxMarks': 20,
            'conductedOn': '2026-06-15T12:00:00.000Z'
          }
        ],
      };

      final model = ChildDashboardModel.fromJson(json);

      expect(model.academicsPct, 84.50);
      expect(model.punctualityPct, 92.30);
      expect(model.behaviourScore, 95.00);
      expect(model.recentNotices.length, 1);
      expect(model.recentNotices.first.title, 'Test Notice');
      expect(model.recentAssessments.length, 1);
      expect(model.recentAssessments.first.title, 'Quiz 1');
      expect(model.recentAssessments.first.marksObtained, 15);
    });

    test('ChildAttendanceSummaryModel parsing from JSON', () {
      final json = {
        'percentage': 95.5,
        'totals': {
          'total': 20,
          'present': 19,
          'absent': 1,
          'late': 0,
        },
        'history': [
          {'date': '2026-06-15', 'status': 'present'}
        ]
      };

      final model = ChildAttendanceSummaryModel.fromJson(json);

      expect(model.percentage, 95.5);
      expect(model.total, 20);
      expect(model.history.length, 1);
      expect(model.history.first.status, 'present');
    });

    test('ChildFeeSummaryModel parsing from JSON', () {
      final json = {
        'summary': {
          'totalAmount': 5000,
          'paidAmount': 3000,
          'pendingAmount': 2000,
          'overdueAmount': 0,
        },
        'fees': [
          {
            'id': 1,
            'term': 'Term 1',
            'dueDate': '2026-06-30',
            'totalAmount': 5000,
            'paidAmount': 3000,
            'status': 'pending',
            'items': [
              {'name': 'Tuition Fee', 'amount': 4000},
              {'name': 'Library Fee', 'amount': 1000}
            ]
          }
        ]
      };

      final model = ChildFeeSummaryModel.fromJson(json);

      expect(model.totalAmount, 5000);
      expect(model.fees.length, 1);
      expect(model.fees.first.term, 'Term 1');
      expect(model.fees.first.items.length, 2);
    });

    test('ChildAssessmentDetailModel parsing from JSON', () {
      final json = {
        'markId': 1,
        'assessmentId': 10,
        'title': 'Final Exam',
        'subjectId': 2,
        'type': 'exam',
        'conductedOn': '2026-06-15T12:00:00.000Z',
        'marksObtained': 85,
        'maxMarks': 100,
        'passMarks': 40,
        'isAbsent': false,
        'passed': true,
        'percentage': 85.0,
        'note': 'Well done!'
      };

      final model = ChildAssessmentDetailModel.fromJson(json);

      expect(model.title, 'Final Exam');
      expect(model.passed, isTrue);
      expect(model.percentage, 85.0);
      expect(model.note, 'Well done!');
    });

    test('ChildBehaviourSummaryModel parsing from JSON', () {
      final json = {
        'behaviourScore': 90.0,
        'summary': {
          'positiveCount': 4,
          'negativeCount': 1,
          'totalWeightDelta': 3.0,
        },
        'logs': [
          {
            'id': 1,
            'date': '2026-06-15',
            'preset': 'Good discipline',
            'note': 'Kept classroom clean',
            'kind': 'positive',
            'weight': 1,
            'category': 'discipline'
          }
        ]
      };

      final model = ChildBehaviourSummaryModel.fromJson(json);

      expect(model.behaviourScore, 90.0);
      expect(model.logs.length, 1);
      expect(model.logs.first.preset, 'Good discipline');
    });
  });

  group('ParentChildAccessValidator Tests', () {
    test('parentChildAccessValidatorProvider validates ownership correctly',
        () async {
      SharedPreferences.setMockInitialValues({
        'loginType': 'parent',
        'parent_token': 'test-parent-token',
        'parent_data':
            '{"user": {"name": "Rishabh Pal", "phone": "1234567890", "email": "rishabh@example.com"}, "children": [{"id": 425, "name": "Harsh Pal", "className": "10-A", "relation": "Father", "schoolName": "St. Pauls"}]}',
      });

      final sharedPrefs = await SharedPreferences.getInstance();
      final prefsService = SharedPreferencesService(sharedPrefs);

      final container = ProviderContainer(
        overrides: [
          sharedPreferencesServiceProvider.overrideWithValue(prefsService),
        ],
      );

      final validator = container.read(parentChildAccessValidatorProvider);

      // Verify validation returns true for mapped child
      expect(validator(425), isTrue);

      // Verify validation returns false for unmapped child
      expect(validator(999), isFalse);
    });
  });
}
