import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';

class NotificationsRemoteDataSource {
  final ApiClient _apiClient;
  NotificationsRemoteDataSource(this._apiClient);

  Future<List<dynamic>> getNotifications() async {
    final response = await _apiClient.get(ApiConstants.notifications);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] is List) {
      return data['data'] as List;
    }
    return [];
  }

  Future<List<dynamic>> getNotices() async {
    final response = await _apiClient.get(ApiConstants.notices);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] is List) {
      return data['data'] as List;
    }
    return [];
  }
}
