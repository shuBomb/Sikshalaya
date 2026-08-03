import 'package:shared_preferences/shared_preferences.dart';

class SharedPreferencesService {
  final SharedPreferences _prefs;

  SharedPreferencesService(this._prefs);

  static const String _keyToken = 'auth_token';
  static const String _keyUserId = 'auth_user_id';
  static const String _keyUserName = 'auth_user_name';
  static const String _keyUserEmail = 'auth_user_email';
  static const String _keyUserRole = 'auth_user_role';
  static const String _keyUserBranch = 'auth_user_branch';
  static const String _keyPrincipalName = 'auth_principal_name';
  static const String _keyPrincipalEmail = 'auth_principal_email';
  static const String _keySuperAdminName = 'auth_super_admin_name';
  static const String _keySuperAdminEmail = 'auth_super_admin_email';
  static const String _keyGreenThreshold = 'auth_green_threshold';
  static const String _keyYellowThreshold = 'auth_yellow_threshold';
  static const String _keyTeacherNorms = 'auth_teacher_norms';
  static const String _keyTeacherNormsVersion = 'auth_teacher_norms_version';
  static const String _keyRequiresNormsAcceptance = 'auth_requires_norms_acceptance';

  // Parent & Separate Session keys
  static const String _keyLoginType = 'loginType';
  static const String _keyTeacherToken = 'teacher_token';
  static const String _keyTeacherData = 'teacher_data';
  static const String _keyParentToken = 'parent_token';
  static const String _keyParentData = 'parent_data';
  static const String _keyParentSelectedChildId = 'parent_selected_child_id';

  // LoginType helper
  String? getLoginType() => _prefs.getString(_keyLoginType);
  Future<void> setLoginType(String type) async => await _prefs.setString(_keyLoginType, type);

  // Separate session getters/setters
  String? getTeacherToken() => _prefs.getString(_keyTeacherToken);
  String? getTeacherData() => _prefs.getString(_keyTeacherData);
  Future<void> saveTeacherSession(String token, String dataJson) async {
    await _prefs.setString(_keyTeacherToken, token);
    await _prefs.setString(_keyTeacherData, dataJson);
    await _prefs.setString(_keyLoginType, 'teacher');
  }

  String? getParentToken() => _prefs.getString(_keyParentToken);
  String? getParentData() => _prefs.getString(_keyParentData);
  int? getParentSelectedChildId() => _prefs.getInt(_keyParentSelectedChildId);
  Future<void> saveParentSelectedChildId(int? id) async {
    if (id != null) {
      await _prefs.setInt(_keyParentSelectedChildId, id);
    } else {
      await _prefs.remove(_keyParentSelectedChildId);
    }
  }

  Future<void> saveParentSession(String token, String dataJson, int? selectedChildId) async {
    await _prefs.setString(_keyParentToken, token);
    await _prefs.setString(_keyParentData, dataJson);
    await _prefs.setString(_keyLoginType, 'parent');
    await saveParentSelectedChildId(selectedChildId);
  }

  Future<void> clearParentSession() async {
    await _prefs.remove(_keyParentToken);
    await _prefs.remove(_keyParentData);
    await _prefs.remove(_keyParentSelectedChildId);
    await _prefs.remove(_keyLoginType);
  }

  Future<void> clearTeacherSession() async {
    await _prefs.remove(_keyTeacherToken);
    await _prefs.remove(_keyTeacherData);
    await _prefs.remove(_keyLoginType);
    await clearAuthData();
  }

  bool hasTeacherSession() => _prefs.getString(_keyTeacherToken) != null || _prefs.getString(_keyToken) != null;
  bool hasParentSession() => _prefs.getString(_keyParentToken) != null;

  Future<void> saveAuthData({
    required String token,
    required String id,
    required String name,
    required String email,
    required String role,
    required String branch,
    String? principalName,
    String? principalEmail,
    String? superAdminName,
    String? superAdminEmail,
    required int greenThreshold,
    required int yellowThreshold,
    String? teacherNorms,
    required int teacherNormsVersion,
    required bool requiresNormsAcceptance,
  }) async {
    await _prefs.setString(_keyToken, token);
    await _prefs.setString(_keyTeacherToken, token); // also save here
    await _prefs.setString(_keyUserId, id);
    await _prefs.setString(_keyUserName, name);
    await _prefs.setString(_keyUserEmail, email);
    await _prefs.setString(_keyUserRole, role);
    await _prefs.setString(_keyUserBranch, branch);
    
    if (principalName != null) await _prefs.setString(_keyPrincipalName, principalName);
    else await _prefs.remove(_keyPrincipalName);

    if (principalEmail != null) await _prefs.setString(_keyPrincipalEmail, principalEmail);
    else await _prefs.remove(_keyPrincipalEmail);

    if (superAdminName != null) await _prefs.setString(_keySuperAdminName, superAdminName);
    else await _prefs.remove(_keySuperAdminName);

    if (superAdminEmail != null) await _prefs.setString(_keySuperAdminEmail, superAdminEmail);
    else await _prefs.remove(_keySuperAdminEmail);

    await _prefs.setInt(_keyGreenThreshold, greenThreshold);
    await _prefs.setInt(_keyYellowThreshold, yellowThreshold);

    if (teacherNorms != null) await _prefs.setString(_keyTeacherNorms, teacherNorms);
    else await _prefs.remove(_keyTeacherNorms);

    await _prefs.setInt(_keyTeacherNormsVersion, teacherNormsVersion);
    await _prefs.setBool(_keyRequiresNormsAcceptance, requiresNormsAcceptance);
    await _prefs.setString(_keyLoginType, 'teacher'); // also save here
  }

  String? getToken() {
    final type = getLoginType();
    if (type == 'parent') {
      return getParentToken();
    }
    return getTeacherToken() ?? _prefs.getString(_keyToken);
  }

  String? getUserId() => _prefs.getString(_keyUserId);
  String? getUserName() => _prefs.getString(_keyUserName);
  String? getUserEmail() => _prefs.getString(_keyUserEmail);
  String? getUserRole() => _prefs.getString(_keyUserRole);
  String? getUserBranch() => _prefs.getString(_keyUserBranch);
  String? getPrincipalName() => _prefs.getString(_keyPrincipalName);
  String? getPrincipalEmail() => _prefs.getString(_keyPrincipalEmail);
  String? getSuperAdminName() => _prefs.getString(_keySuperAdminName);
  String? getSuperAdminEmail() => _prefs.getString(_keySuperAdminEmail);
  int? getGreenThreshold() => _prefs.getInt(_keyGreenThreshold);
  int? getYellowThreshold() => _prefs.getInt(_keyYellowThreshold);
  String? getTeacherNorms() => _prefs.getString(_keyTeacherNorms);
  int? getTeacherNormsVersion() => _prefs.getInt(_keyTeacherNormsVersion);
  bool? getRequiresNormsAcceptance() => _prefs.getBool(_keyRequiresNormsAcceptance);

  Future<void> clearAuthData() async {
    await _prefs.remove(_keyToken);
    await _prefs.remove(_keyUserId);
    await _prefs.remove(_keyUserName);
    await _prefs.remove(_keyUserEmail);
    await _prefs.remove(_keyUserRole);
    await _prefs.remove(_keyUserBranch);
    await _prefs.remove(_keyPrincipalName);
    await _prefs.remove(_keyPrincipalEmail);
    await _prefs.remove(_keySuperAdminName);
    await _prefs.remove(_keySuperAdminEmail);
    await _prefs.remove(_keyGreenThreshold);
    await _prefs.remove(_keyYellowThreshold);
    await _prefs.remove(_keyTeacherNorms);
    await _prefs.remove(_keyTeacherNormsVersion);
    await _prefs.remove(_keyRequiresNormsAcceptance);
    await _prefs.remove(_keyLoginType);
    await _prefs.remove(_keyTeacherToken);
    await _prefs.remove(_keyTeacherData);
  }

  // Notification cache keys
  static const String _keyParentNotificationsCache = 'parent_notifications_cache';
  static const String _keyParentUnreadCountCache = 'parent_unread_count_cache';
  static const String _keyTeacherNotificationsCache = 'teacher_notifications_cache';
  static const String _keyTeacherUnreadCountCache = 'teacher_unread_count_cache';

  String? getParentNotificationsCache() => _prefs.getString(_keyParentNotificationsCache);
  Future<void> setParentNotificationsCache(String data) async => await _prefs.setString(_keyParentNotificationsCache, data);

  int? getParentUnreadCountCache() => _prefs.getInt(_keyParentUnreadCountCache);
  Future<void> setParentUnreadCountCache(int count) async => await _prefs.setInt(_keyParentUnreadCountCache, count);

  String? getTeacherNotificationsCache() => _prefs.getString(_keyTeacherNotificationsCache);
  Future<void> setTeacherNotificationsCache(String data) async => await _prefs.setString(_keyTeacherNotificationsCache, data);

  int? getTeacherUnreadCountCache() => _prefs.getInt(_keyTeacherUnreadCountCache);
  Future<void> setTeacherUnreadCountCache(int count) async => await _prefs.setInt(_keyTeacherUnreadCountCache, count);
}
