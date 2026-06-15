import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';
import '../models/behaviour_log_model.dart';
import '../models/behaviour_metric_model.dart';
import '../models/student_model.dart';

class StudentRemoteDataSource {
  final ApiClient _apiClient;

  StudentRemoteDataSource(this._apiClient);

  Future<List<Student>> getStudents(String classId) async {
    final response = await _apiClient
        .get(ApiConstants.students, queryParameters: {'classId': classId});
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      return (data['data'] as List)
          .map((item) => Student.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    return [];
  }

  Future<Student> getStudentById(String studentId) async {
    final response =
        await _apiClient.get(ApiConstants.studentProfile(studentId));
    final data = response.data as Map<String, dynamic>;
    final studentData = data['data'] ?? data['student'];
    if (studentData == null) {
      throw ApiException(message: 'Student data not found in response');
    }
    return Student.fromJson(studentData as Map<String, dynamic>);
  }

  Future<List<BehaviourLog>> getBehaviourLogs(String studentId) async {
    final response = await _apiClient.get(ApiConstants.behaviourLogs,
        queryParameters: {'studentId': studentId});
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      return (data['data'] as List)
          .map((item) => BehaviourLog.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    return [];
  }

  Future<bool> logBehaviour(String studentId, int metricId) async {
    final response = await _apiClient.post(
      ApiConstants.behaviourLogs,
      data: {
        'studentIds': [int.parse(studentId)],
        'metricId': metricId,
        'note': '',
      },
    );
    return response.statusCode == 201;
  }

  Future<List<BehaviourMetric>> getBehaviourMetrics() async {
    final response = await _apiClient.get(ApiConstants.behaviourMetrics);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      return (data['data'] as List)
          .map((item) => BehaviourMetric.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    return [];
  }

  Future<List<dynamic>> getMarksHistory(String studentId) async {
    final response = await _apiClient.get(ApiConstants.assessments,
        queryParameters: {'studentId': studentId});
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      return data['data'] as List<dynamic>;
    }
    return [];
  }

  Future<List<dynamic>> getAttendanceHistory(String studentId) async {
    final response = await _apiClient.get(ApiConstants.attendance,
        queryParameters: {'studentId': studentId});
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      return data['data'] as List<dynamic>;
    }
    return [];
  }
}
