class ChildProfileModel {
  final int id;
  final String name;
  final String admissionNo;
  final String? dateOfBirth;
  final String gender;
  final String? bloodGroup;
  final String? photo;
  final int schoolId;
  final int classId;
  final String section;
  final int? rollNo;
  final String schoolName;
  final String schoolCity;
  final String className;
  final String relation;
  final String? classTeacherName;

  const ChildProfileModel({
    required this.id,
    required this.name,
    required this.admissionNo,
    this.dateOfBirth,
    required this.gender,
    this.bloodGroup,
    this.photo,
    required this.schoolId,
    required this.classId,
    required this.section,
    this.rollNo,
    required this.schoolName,
    required this.schoolCity,
    required this.className,
    required this.relation,
    this.classTeacherName,
  });

  factory ChildProfileModel.fromJson(Map<String, dynamic> json) {
    final data = json['data'] as Map<String, dynamic>? ?? json;
    final s = data['student'] as Map<String, dynamic>? ?? data;
    final sch = s['School'] as Map<String, dynamic>?;
    final cls = s['Class'] as Map<String, dynamic>?;

    return ChildProfileModel(
      id: s['id'] as int? ?? 0,
      name: s['name'] as String? ?? '',
      admissionNo: s['admissionNo'] as String? ?? '',
      dateOfBirth: s['dateOfBirth'] as String?,
      gender: s['gender'] as String? ?? 'Unknown',
      bloodGroup: s['bloodGroup'] as String?,
      photo: s['photo'] as String?,
      schoolId: s['schoolId'] as int? ?? 0,
      classId: s['classId'] as int? ?? 0,
      section: s['section'] as String? ?? cls?['section'] as String? ?? '',
      rollNo: s['rollNo'] as int?,
      schoolName: sch?['name'] as String? ?? 'Sikshalaya School',
      schoolCity: sch?['city'] as String? ?? '',
      className: cls?['name'] as String? ?? '',
      relation: json['relation'] as String? ?? data['relation'] as String? ?? 'Guardian',
      classTeacherName: (cls?['classTeacher'] as Map<String, dynamic>?)?['name'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'student': {
        'id': id,
        'name': name,
        'admissionNo': admissionNo,
        'dateOfBirth': dateOfBirth,
        'gender': gender,
        'bloodGroup': bloodGroup,
        'photo': photo,
        'schoolId': schoolId,
        'classId': classId,
        'section': section,
        'rollNo': rollNo,
        'School': {
          'name': schoolName,
          'city': schoolCity,
        },
        'Class': {
          'name': className,
          'section': section,
          'classTeacher': classTeacherName != null ? {'name': classTeacherName} : null,
        }
      },
      'relation': relation,
    };
  }
}
