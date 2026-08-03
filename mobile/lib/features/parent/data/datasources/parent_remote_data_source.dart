import 'package:dio/dio.dart';
import 'package:http_parser/http_parser.dart';
import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';
import '../models/child_assessment_detail_model.dart';
import '../models/child_attendance_summary_model.dart';
import '../models/child_dashboard_model.dart';
import '../models/child_fee_summary_model.dart';
import '../models/child_behaviour_summary_model.dart';
import '../models/child_profile_model.dart';
import '../models/parent_notification_model.dart';
import '../models/parent_profile_model.dart';

class ParentRemoteDataSource {
  final ApiClient _apiClient;

  ParentRemoteDataSource(this._apiClient);

  Future<ParentProfileModel> getParentProfile() async {
    final response = await _apiClient.get(ApiConstants.parentProfile);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['profile'] != null) {
      return ParentProfileModel.fromJson(data['profile'] as Map<String, dynamic>);
    }
    if (data['success'] == true && data['data'] != null) {
      return ParentProfileModel.fromJson(data['data'] as Map<String, dynamic>);
    }
    return ParentProfileModel.fromJson(data);
  }

  Future<ParentProfileModel> updateParentProfile(String name, String email) async {
    final response = await _apiClient.put(
      ApiConstants.parentProfile,
      data: {
        'name': name,
        'email': email,
      },
    );
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['profile'] != null) {
      return ParentProfileModel.fromJson(data['profile'] as Map<String, dynamic>);
    }
    return ParentProfileModel.fromJson(data);
  }

  Future<Map<String, dynamic>> uploadParentAvatar(String filePath) async {
    final fileName = filePath.split('/').last;
    final fileExt = fileName.split('.').last.toLowerCase();
    
    MediaType? contentType;
    if (fileExt == 'png') {
      contentType = MediaType('image', 'png');
    } else if (fileExt == 'jpg' || fileExt == 'jpeg') {
      contentType = MediaType('image', 'jpeg');
    }

    final formData = FormData.fromMap({
      'avatar': await MultipartFile.fromFile(
        filePath,
        filename: fileName,
        contentType: contentType,
      ),
    });
    final response = await _apiClient.post(
      '${ApiConstants.parentProfile}/avatar',
      data: formData,
    );
    return response.data as Map<String, dynamic>;
  }

  Future<void> deleteParentAvatar() async {
    await _apiClient.delete('${ApiConstants.parentProfile}/avatar');
  }

  Future<List<ParentNotificationModel>> getNotifications() async {
    final response = await _apiClient.get(ApiConstants.parentNotifications);
    final data = response.data as Map<String, dynamic>;
    final List<dynamic> list;
    if (data['success'] == true && data['data'] != null) {
      list = data['data'] as List<dynamic>;
    } else if (data['success'] == true && data['notifications'] != null) {
      list = data['notifications'] as List<dynamic>;
    } else {
      list = [];
    }
    return list.map((item) {
      final map = Map<String, dynamic>.from(item as Map);
      map['type'] = 'notification';
      map['sourceTable'] = 'notifications';
      map['sourceRole'] = 'parent';
      return ParentNotificationModel.fromJson(map);
    }).toList();
  }

  Future<List<ParentNotificationModel>> getNotices() async {
    final response = await _apiClient.get(ApiConstants.notices);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      final list = data['data'] as List<dynamic>;
      return list.map((item) {
        final map = Map<String, dynamic>.from(item as Map);
        map['type'] = 'notice';
        map['sourceTable'] = 'notices';
        map['sourceRole'] = 'parent';
        return ParentNotificationModel.fromJson(map);
      }).toList();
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
    final response = await _apiClient.get(ApiConstants.parentUnreadNotificationsCount);
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['data'] != null) {
      final val = data['data'];
      if (val is num) {
        return val.toInt();
      } else if (val is Map && val['unreadCount'] is num) {
        return (val['unreadCount'] as num).toInt();
      }
    }
    if (data['success'] == true && data['count'] is num) {
      return (data['count'] as num).toInt();
    }
    return 0;
  }

  // Sprint 2: Child Details Methods

  Future<ChildProfileModel> getChildProfile(int studentId) async {
    final response = await _apiClient.get('/parent/child/$studentId');
    final data = response.data as Map<String, dynamic>;
    return ChildProfileModel.fromJson(data);
  }

  Future<ChildDashboardModel> getChildDashboard(int studentId) async {
    final response = await _apiClient.get('/parent/child/$studentId/dashboard');
    final data = response.data as Map<String, dynamic>;
    return ChildDashboardModel.fromJson(data);
  }

  Future<ChildAttendanceSummaryModel> getChildAttendance(
    int studentId, {
    String? startDate,
    String? endDate,
  }) async {
    final Map<String, dynamic> queryParams = {};
    if (startDate != null) queryParams['startDate'] = startDate;
    if (endDate != null) queryParams['endDate'] = endDate;

    final response = await _apiClient.get(
      '/parent/child/$studentId/attendance',
      queryParameters: queryParams,
    );
    final data = response.data as Map<String, dynamic>;
    return ChildAttendanceSummaryModel.fromJson(data);
  }

  Future<ChildFeeSummaryModel> getChildFees(int studentId) async {
    final response = await _apiClient.get('/parent/child/$studentId/fees');
    final data = response.data as Map<String, dynamic>;
    return ChildFeeSummaryModel.fromJson(data);
  }

  Future<List<ChildAssessmentDetailModel>> getChildAssessments(int studentId) async {
    final response = await _apiClient.get('/parent/child/$studentId/assessments');
    final data = response.data as Map<String, dynamic>;
    if (data['success'] == true && data['assessments'] != null) {
      final list = data['assessments'] as List<dynamic>;
      return list
          .map((item) => ChildAssessmentDetailModel.fromJson(item as Map<String, dynamic>))
          .toList();
    }
    return [];
  }

  Future<ChildBehaviourSummaryModel> getChildBehaviour(int studentId) async {
    final response = await _apiClient.get('/parent/child/$studentId/behaviour');
    final data = response.data as Map<String, dynamic>;
    return ChildBehaviourSummaryModel.fromJson(data);
  }
}
