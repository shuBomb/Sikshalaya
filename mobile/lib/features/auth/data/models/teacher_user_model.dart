class TeacherUser {
  final String id;
  final String name;
  final String email;
  final String role;
  final int? schoolId;
  final String branch;
  final List<String> teaches; // classIds this teacher is assigned to
  final String? principalName;
  final String? principalEmail;
  final String? superAdminName;
  final String? superAdminEmail;
  final int greenThreshold;
  final int yellowThreshold;
  final String? teacherNorms;
  final int teacherNormsVersion;
  final int normsAcceptedVersion;
  final String? normsAcceptedAt;
  final bool requiresNormsAcceptance;

  const TeacherUser({
    required this.id,
    required this.name,
    required this.email,
    this.role = '',
    this.schoolId,
    required this.branch,
    this.teaches = const [],
    this.principalName,
    this.principalEmail,
    this.superAdminName,
    this.superAdminEmail,
    this.greenThreshold = 75,
    this.yellowThreshold = 50,
    this.teacherNorms,
    this.teacherNormsVersion = 0,
    this.normsAcceptedVersion = 0,
    this.normsAcceptedAt,
    this.requiresNormsAcceptance = false,
  });

  factory TeacherUser.fromJson(Map<String, dynamic> json) {
    // Use schoolName from API if present, otherwise fall back to schoolId
    final schoolName = json['schoolName'] as String?;
    final schoolId = json['schoolId'];
    String branch = 'My School';
    if (schoolName != null && schoolName.isNotEmpty) {
      branch = schoolName;
    } else if (schoolId != null) {
      branch = 'School #$schoolId';
    }
    
    final principal = json['principal'] as Map<String, dynamic>?;
    final superadmin = json['superadmin'] as Map<String, dynamic>?;

    return TeacherUser(
      id: json['id']?.toString() ?? '',
      name: json['name'] ?? '',
      email: json['email'] ?? '',
      role: json['role'] ?? '',
      schoolId: schoolId,
      branch: branch,
      teaches: json['teaches'] != null ? List<String>.from(json['teaches']) : const [],
      principalName: principal?['name'] as String?,
      principalEmail: principal?['email'] as String?,
      superAdminName: superadmin?['name'] as String?,
      superAdminEmail: superadmin?['email'] as String?,
      greenThreshold: json['settings']?['greenThreshold'] as int? ?? 75,
      yellowThreshold: json['settings']?['yellowThreshold'] as int? ?? 50,
      teacherNorms: json['teacherNorms'] as String?,
      teacherNormsVersion: json['teacherNormsVersion'] as int? ?? 0,
      normsAcceptedVersion: json['normsAcceptedVersion'] as int? ?? 0,
      normsAcceptedAt: json['normsAcceptedAt'] as String?,
      requiresNormsAcceptance: json['requiresNormsAcceptance'] as bool? ?? false,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'email': email,
      'role': role,
      'schoolId': schoolId,
      'schoolName': branch,
      'teaches': teaches,
      'principal': {
        'name': principalName,
        'email': principalEmail,
      },
      'superadmin': {
        'name': superAdminName,
        'email': superAdminEmail,
      },
      'settings': {
        'greenThreshold': greenThreshold,
        'yellowThreshold': yellowThreshold,
      },
      'teacherNorms': teacherNorms,
      'teacherNormsVersion': teacherNormsVersion,
      'normsAcceptedVersion': normsAcceptedVersion,
      'normsAcceptedAt': normsAcceptedAt,
      'requiresNormsAcceptance': requiresNormsAcceptance,
    };
  }

  TeacherUser copyWith({
    String? id,
    String? name,
    String? email,
    String? role,
    int? schoolId,
    String? branch,
    List<String>? teaches,
    String? principalName,
    String? principalEmail,
    String? superAdminName,
    String? superAdminEmail,
    int? greenThreshold,
    int? yellowThreshold,
    String? teacherNorms,
    int? teacherNormsVersion,
    int? normsAcceptedVersion,
    String? normsAcceptedAt,
    bool? requiresNormsAcceptance,
  }) {
    return TeacherUser(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      role: role ?? this.role,
      schoolId: schoolId ?? this.schoolId,
      branch: branch ?? this.branch,
      teaches: teaches ?? this.teaches,
      principalName: principalName ?? this.principalName,
      principalEmail: principalEmail ?? this.principalEmail,
      superAdminName: superAdminName ?? this.superAdminName,
      superAdminEmail: superAdminEmail ?? this.superAdminEmail,
      greenThreshold: greenThreshold ?? this.greenThreshold,
      yellowThreshold: yellowThreshold ?? this.yellowThreshold,
      teacherNorms: teacherNorms ?? this.teacherNorms,
      teacherNormsVersion: teacherNormsVersion ?? this.teacherNormsVersion,
      normsAcceptedVersion: normsAcceptedVersion ?? this.normsAcceptedVersion,
      normsAcceptedAt: normsAcceptedAt ?? this.normsAcceptedAt,
      requiresNormsAcceptance: requiresNormsAcceptance ?? this.requiresNormsAcceptance,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is TeacherUser && id == other.id;

  @override
  int get hashCode => id.hashCode;
}
