class ClassInfo {
  final String id;
  final String name;
  final String subject;
  final List<String> subjectList;
  final int students;
  final int attendancePercent;
  final String? classTeacherName;

  const ClassInfo({
    required this.id,
    required this.name,
    required this.subject,
    this.subjectList = const [],
    required this.students,
    required this.attendancePercent,
    this.classTeacherName,
  });

  factory ClassInfo.fromJson(Map<String, dynamic> json) {
    final subjects = List<String>.from(json['subjects'] ?? []);
    final teacher = json['classTeacher'] as Map<String, dynamic>?;
    return ClassInfo(
      id: json['id']?.toString() ?? '',
      name: '${json['name'] ?? ''} ${json['section'] ?? ''}'.trim(),
      subject: subjects.isNotEmpty ? subjects.join(', ') : 'General',
      subjectList: subjects.isNotEmpty ? subjects : ['General'],
      students: (json['studentCount'] ?? json['totalStudents'] ?? json['students'] ?? 0) as int,
      attendancePercent: (json['attendancePercent'] ?? 90) as int,
      classTeacherName: teacher?['name'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name.split(' ').first,
      'section': name.split(' ').length > 1 ? name.split(' ').last : '',
      'subjects': subjectList,
      'studentCount': students,
      'attendancePercent': attendancePercent,
      'classTeacher': {
        'name': classTeacherName,
      },
    };
  }

  ClassInfo copyWith({
    String? id,
    String? name,
    String? subject,
    List<String>? subjectList,
    int? students,
    int? attendancePercent,
    String? classTeacherName,
  }) {
    return ClassInfo(
      id: id ?? this.id,
      name: name ?? this.name,
      subject: subject ?? this.subject,
      subjectList: subjectList ?? this.subjectList,
      students: students ?? this.students,
      attendancePercent: attendancePercent ?? this.attendancePercent,
      classTeacherName: classTeacherName ?? this.classTeacherName,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is ClassInfo && id == other.id;

  @override
  int get hashCode => id.hashCode;
}
