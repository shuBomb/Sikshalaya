class Student {
  final String id;
  final String name;
  final String roll;
  final String classSection; // e.g. "9-B"
  final int? age;
  final double? academicsPct;
  final double? punctualityPct;
  final double? behaviourScore;
  final bool isUnderperformer;
  final List<String> flaggedDims; // e.g. ["academics", "behaviour"]
  final String? guardianName;
  final String? guardianRelation;
  final String? guardianPhone;
  final String? guardianEmail;

  const Student({
    required this.id,
    required this.name,
    required this.roll,
    this.classSection = '',
    this.age,
    this.academicsPct,
    this.punctualityPct,
    this.behaviourScore,
    this.isUnderperformer = false,
    this.flaggedDims = const [],
    this.guardianName,
    this.guardianRelation,
    this.guardianPhone,
    this.guardianEmail,
  });

  factory Student.fromJson(Map<String, dynamic> json) {
    final dims = List<String>.from(json['underperformerDims'] ?? []);
    return Student(
      id: json['id']?.toString() ?? '',
      name: json['name'] ?? '',
      roll: json['rollNo'] != null ? '#${json['rollNo']}' : (json['admissionNo'] ?? ''),
      classSection: json['section'] ?? '',
      age: json['dateOfBirth'] != null ? _calculateAge(json['dateOfBirth']) : null,
      academicsPct: (json['academicsPct'] as num?)?.toDouble(),
      punctualityPct: (json['punctualityPct'] as num?)?.toDouble(),
      behaviourScore: (json['behaviourScore'] as num?)?.toDouble(),
      isUnderperformer: json['isUnderperformer'] ?? false,
      flaggedDims: dims,
      guardianName: json['guardianName'],
      guardianRelation: json['guardianRelation'],
      guardianPhone: json['guardianPhone'],
      guardianEmail: json['guardianEmail'],
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'rollNo': roll.replaceAll('#', ''),
      'section': classSection,
      'underperformerDims': flaggedDims,
      'academicsPct': academicsPct,
      'punctualityPct': punctualityPct,
      'behaviourScore': behaviourScore,
      'isUnderperformer': isUnderperformer,
      'guardianName': guardianName,
      'guardianRelation': guardianRelation,
      'guardianPhone': guardianPhone,
      'guardianEmail': guardianEmail,
    };
  }

  Student copyWith({
    String? id,
    String? name,
    String? roll,
    String? classSection,
    int? age,
    double? academicsPct,
    double? punctualityPct,
    double? behaviourScore,
    bool? isUnderperformer,
    List<String>? flaggedDims,
    String? guardianName,
    String? guardianRelation,
    String? guardianPhone,
    String? guardianEmail,
  }) {
    return Student(
      id: id ?? this.id,
      name: name ?? this.name,
      roll: roll ?? this.roll,
      classSection: classSection ?? this.classSection,
      age: age ?? this.age,
      academicsPct: academicsPct ?? this.academicsPct,
      punctualityPct: punctualityPct ?? this.punctualityPct,
      behaviourScore: behaviourScore ?? this.behaviourScore,
      isUnderperformer: isUnderperformer ?? this.isUnderperformer,
      flaggedDims: flaggedDims ?? this.flaggedDims,
      guardianName: guardianName ?? this.guardianName,
      guardianRelation: guardianRelation ?? this.guardianRelation,
      guardianPhone: guardianPhone ?? this.guardianPhone,
      guardianEmail: guardianEmail ?? this.guardianEmail,
    );
  }

  static int? _calculateAge(String dobStr) {
    try {
      final dob = DateTime.parse(dobStr);
      final today = DateTime.now();
      int age = today.year - dob.year;
      if (today.month < dob.month || (today.month == dob.month && today.day < dob.day)) {
        age--;
      }
      return age;
    } catch (_) {
      return null;
    }
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is Student && id == other.id;

  @override
  int get hashCode => id.hashCode;
}
