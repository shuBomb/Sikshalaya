import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';
import '../models/assessment_model.dart';
import '../models/assessment_type_model.dart';

class MarksRemoteDataSource {
  final ApiClient _apiClient;

  MarksRemoteDataSource(this._apiClient);

  Future<List<AssessmentType>> getAssessmentTypes() async {
    final response = await _apiClient.get(ApiConstants.assessmentTypes);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      return (data['data'] as List)
          .map((e) => AssessmentType.fromJson(e as Map<String, dynamic>))
          .toList();
    }
    return [];
  }

  Future<Assessment?> createAssessment({
    required String classId,
    required String type,
    required String subjectId,
    String? chapterId,
    int? maxMarks,
  }) async {
    final response = await _apiClient.post(ApiConstants.assessments, data: {
      'classNum': classId,
      'section': 'A',
      'type': type,
      'subjectId': subjectId,
      'chapterId': chapterId,
      if (maxMarks != null) 'maxMarks': maxMarks,
    });
    if (response.statusCode == 201 && response.data != null) {
      final data = response.data as Map<String, dynamic>;
      if (data['success'] == true && data['data'] != null) {
        return Assessment.fromJson(data['data'] as Map<String, dynamic>);
      }
    }
    return null;
  }

  Future<Assessment?> getAssessment(String id) async {
    final response = await _apiClient.get(ApiConstants.assessments);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      final list = data['data'] as List;
      final found = list.firstWhere(
        (a) => a['id']?.toString() == id,
        orElse: () => null,
      );
      if (found != null) {
        return Assessment.fromJson(found as Map<String, dynamic>);
      }
    }
    return null;
  }

  Future<bool> saveMark(
    String assessmentId,
    String studentId,
    double marks,
    bool isAbsent, {
    double? writtenMarks,
    double? oralMarks,
  }) async {
    final response = await _apiClient.patch(
      ApiConstants.studentAssessmentMarks(assessmentId, studentId),
      data: {
        'marksObtained': marks,
        'isAbsent': isAbsent,
        'writtenMarks': writtenMarks,
        'oralMarks': oralMarks,
        'tags': [],
        'note': '',
      },
    );
    return response.statusCode == 200;
  }

  Future<bool> submitAssessment(String assessmentId) async {
    final response = await _apiClient.post(ApiConstants.submitAssessment(assessmentId));
    return response.statusCode == 200;
  }
}
