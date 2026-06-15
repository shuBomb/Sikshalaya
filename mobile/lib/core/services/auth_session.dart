import 'shared_preferences_service.dart';

class AuthenticationSession {
  final String? token;
  final String? id;
  final String? name;
  final String? email;
  final String? role;
  final String? branch;
  final String? principalName;
  final String? principalEmail;
  final String? superAdminName;
  final String? superAdminEmail;
  final int greenThreshold;
  final int yellowThreshold;
  final String? teacherNorms;
  final int teacherNormsVersion;
  final bool requiresNormsAcceptance;

  const AuthenticationSession({
    this.token,
    this.id,
    this.name,
    this.email,
    this.role,
    this.branch,
    this.principalName,
    this.principalEmail,
    this.superAdminName,
    this.superAdminEmail,
    this.greenThreshold = 75,
    this.yellowThreshold = 50,
    this.teacherNorms,
    this.teacherNormsVersion = 0,
    this.requiresNormsAcceptance = false,
  });

  bool get isAuthenticated => token != null && token!.isNotEmpty;

  AuthenticationSession copyWith({
    String? token,
    String? id,
    String? name,
    String? email,
    String? role,
    String? branch,
    String? principalName,
    String? principalEmail,
    String? superAdminName,
    String? superAdminEmail,
    int? greenThreshold,
    int? yellowThreshold,
    String? teacherNorms,
    int? teacherNormsVersion,
    bool? requiresNormsAcceptance,
  }) {
    return AuthenticationSession(
      token: token ?? this.token,
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      role: role ?? this.role,
      branch: branch ?? this.branch,
      principalName: principalName ?? this.principalName,
      principalEmail: principalEmail ?? this.principalEmail,
      superAdminName: superAdminName ?? this.superAdminName,
      superAdminEmail: superAdminEmail ?? this.superAdminEmail,
      greenThreshold: greenThreshold ?? this.greenThreshold,
      yellowThreshold: yellowThreshold ?? this.yellowThreshold,
      teacherNorms: teacherNorms ?? this.teacherNorms,
      teacherNormsVersion: teacherNormsVersion ?? this.teacherNormsVersion,
      requiresNormsAcceptance: requiresNormsAcceptance ?? this.requiresNormsAcceptance,
    );
  }

  factory AuthenticationSession.fromSharedPreferences(SharedPreferencesService service) {
    final token = service.getToken();
    if (token == null) {
      return const AuthenticationSession();
    }
    return AuthenticationSession(
      token: token,
      id: service.getUserId(),
      name: service.getUserName(),
      email: service.getUserEmail(),
      role: service.getUserRole(),
      branch: service.getUserBranch(),
      principalName: service.getPrincipalName(),
      principalEmail: service.getPrincipalEmail(),
      superAdminName: service.getSuperAdminName(),
      superAdminEmail: service.getSuperAdminEmail(),
      greenThreshold: service.getGreenThreshold() ?? 75,
      yellowThreshold: service.getYellowThreshold() ?? 50,
      teacherNorms: service.getTeacherNorms(),
      teacherNormsVersion: service.getTeacherNormsVersion() ?? 0,
      requiresNormsAcceptance: service.getRequiresNormsAcceptance() ?? false,
    );
  }

  static const empty = AuthenticationSession();
}
