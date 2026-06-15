import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';

class AttendanceRemoteDataSource {
  final ApiClient _apiClient;

  AttendanceRemoteDataSource(this._apiClient);

  Future<List<dynamic>> getAttendance(String classId, {String? date}) async {
    final params = <String, dynamic>{'classId': classId};
    if (date != null) params['date'] = date;
    
    final response = await _apiClient.get(ApiConstants.teacherAttendance, queryParameters: params);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      return data['data'] as List;
    }
    return [];
  }

  Future<bool> saveAttendance(String classId, String date, List<Map<String, dynamic>> records) async {
    final response = await _apiClient.post(
      ApiConstants.teacherAttendance,
      data: {
        'classId': classId,
        'date': date,
        'records': records,
      },
    );
    return response.statusCode == 200;
  }
}
