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

  Future<void> markNoticeAsRead(String id) async {
    await _apiClient.post('${ApiConstants.notices}/$id/read');
  }

  Future<void> markAllNoticesAsRead() async {
    await _apiClient.post('${ApiConstants.notices}/read-all');
  }

  Future<void> markNotificationAsRead(String id) async {
    await _apiClient.patch('/notifications/$id/read');
  }

  Future<void> markAllNotificationsAsRead() async {
    await _apiClient.patch('/notifications/read-all');
  }

  Future<int> getUnreadNotificationsCount() async {
    final responseNotifs = await _apiClient.get('${ApiConstants.notifications}?unreadOnly=true');
    final dataNotifs = responseNotifs.data as Map<String, dynamic>;
    int notifsCount = 0;
    if (dataNotifs['success'] == true && dataNotifs['data'] is List) {
      notifsCount = (dataNotifs['data'] as List).length;
    }

    final responseNotices = await _apiClient.get('${ApiConstants.notices}/unread-count');
    final dataNotices = responseNotices.data as Map<String, dynamic>;
    int noticesCount = 0;
    if (dataNotices['success'] == true && dataNotices['count'] is num) {
      noticesCount = (dataNotices['count'] as num).toInt();
    }

    return notifsCount + noticesCount;
  }
}
