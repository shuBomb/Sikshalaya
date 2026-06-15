import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';
import '../models/chapter_model.dart';
import '../models/class_info_model.dart';

class ClassesRemoteDataSource {
  final ApiClient _apiClient;

  ClassesRemoteDataSource(this._apiClient);

  Future<List<ClassInfo>> getClasses() async {
    final response = await _apiClient.get(ApiConstants.teacherClasses);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      return (data['data'] as List)
          .map((item) => ClassInfo.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    return [];
  }

  Future<ClassInfo?> getClassById(String classId) async {
    final response = await _apiClient.get(ApiConstants.classDetail(classId));
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      return ClassInfo.fromJson(data['data'] as Map<String, dynamic>);
    }
    return null;
  }

  Future<List<Chapter>> getChapters(String classId) async {
    final response = await _apiClient.get(
      ApiConstants.teacherChapters,
      queryParameters: {'classId': classId},
    );
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      return (data['data'] as List)
          .map((item) => Chapter.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    return [];
  }
}
