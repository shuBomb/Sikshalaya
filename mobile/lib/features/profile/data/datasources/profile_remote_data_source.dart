import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';

class ProfileRemoteDataSource {
  final ApiClient _apiClient;
  ProfileRemoteDataSource(this._apiClient);

  Future<Map<String, dynamic>?> getPerformanceSummary() async {
    final response = await _apiClient.get(ApiConstants.performanceSummary);
    final data = response.data as Map<String, dynamic>;
    if (data['data'] is Map<String, dynamic>) {
      return data['data'] as Map<String, dynamic>;
    }
    return data;
  }

  Future<bool> requestAccountDeletion() async {
    final response = await _apiClient.post(ApiConstants.requestAccountDeletion);
    final data = response.data as Map<String, dynamic>;
    return data['success'] == true;
  }
}

