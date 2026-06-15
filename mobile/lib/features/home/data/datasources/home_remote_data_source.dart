import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';

class HomeRemoteDataSource {
  final ApiClient _apiClient;
  HomeRemoteDataSource(this._apiClient);

  Future<List<dynamic>> getPendingTasks() async {
    final response = await _apiClient.get(ApiConstants.pendingTasks);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] is List) {
      return data['data'] as List;
    }
    return [];
  }
}
