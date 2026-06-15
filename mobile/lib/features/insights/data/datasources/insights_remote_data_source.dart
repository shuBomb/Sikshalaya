import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';

class InsightsRemoteDataSource {
  final ApiClient _apiClient;
  InsightsRemoteDataSource(this._apiClient);

  Future<Map<String, dynamic>> getOverview() async {
    final response = await _apiClient.get(ApiConstants.studentOverview);
    final data = response.data as Map<String, dynamic>;
    if (data['data'] is Map<String, dynamic>) {
      return data['data'] as Map<String, dynamic>;
    }
    return {'green': [], 'yellow': [], 'red': []};
  }
}
