import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';
import '../models/teacher_user_model.dart';

class AuthRemoteDataSource {
  final ApiClient _apiClient;

  AuthRemoteDataSource(this._apiClient);

  Future<Map<String, dynamic>> login(String email, String password) async {
    final response = await _apiClient.post(ApiConstants.login, data: {
      'email': email.trim().toLowerCase(),
      'password': password.trim(),
    });
    return response.data as Map<String, dynamic>;
  }

  Future<TeacherUser> getCurrentUser() async {
    final response = await _apiClient.get(ApiConstants.me);
    final data = response.data as Map<String, dynamic>;
    final userData = data['data'] ?? data['user'];
    if (userData == null) {
      throw ApiException(message: 'User data not found in response');
    }
    return TeacherUser.fromJson(userData as Map<String, dynamic>);
  }

  Future<void> logout() async {
    await _apiClient.post(ApiConstants.logout);
  }

  Future<bool> acceptNorms() async {
    final response = await _apiClient.post(ApiConstants.acceptNorms);
    final data = response.data as Map<String, dynamic>;
    return data['success'] == true;
  }

  Future<Map<String, dynamic>> sendParentOtp(String phone) async {
    final response = await _apiClient.post(ApiConstants.sendParentOtp, data: {
      'phone': phone.trim(),
    });
    return response.data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> verifyParentOtp(String phone, String otp) async {
    final response = await _apiClient.post(ApiConstants.verifyParentOtp, data: {
      'phone': phone.trim(),
      'otp': otp.trim(),
    });
    return response.data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> getCurrentParent() async {
    final response = await _apiClient.get(ApiConstants.currentParent);
    return response.data as Map<String, dynamic>;
  }

  Future<void> parentLogout() async {
    await _apiClient.post(ApiConstants.parentLogout);
  }
}
