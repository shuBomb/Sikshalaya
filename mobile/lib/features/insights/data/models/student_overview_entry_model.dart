class StudentOverviewEntry {
  final String id;
  final String name;
  final String? rollNo;
  final String? admissionNo;
  final double academicsPct;
  final double punctualityPct;
  final double? behaviourScore;
  final int combinedScore;
  final String? className;
  final String category; // 'green' | 'yellow' | 'red'

  const StudentOverviewEntry({
    required this.id,
    required this.name,
    this.rollNo,
    this.admissionNo,
    required this.academicsPct,
    required this.punctualityPct,
    this.behaviourScore,
    required this.combinedScore,
    this.className,
    required this.category,
  });

  factory StudentOverviewEntry.fromJson(Map<String, dynamic> json, String category) {
    return StudentOverviewEntry(
      id: json['id']?.toString() ?? '',
      name: json['name'] ?? '',
      rollNo: json['rollNo']?.toString(),
      admissionNo: json['admissionNo']?.toString(),
      academicsPct: (json['academicsPct'] as num?)?.toDouble() ?? 0,
      punctualityPct: (json['punctualityPct'] as num?)?.toDouble() ?? 0,
      behaviourScore: (json['behaviourScore'] as num?)?.toDouble(),
      combinedScore: (json['combinedScore'] as num?)?.toInt() ?? 0,
      className: json['class'] as String?,
      category: category,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'rollNo': rollNo,
      'admissionNo': admissionNo,
      'academicsPct': academicsPct,
      'punctualityPct': punctualityPct,
      'behaviourScore': behaviourScore,
      'combinedScore': combinedScore,
      'class': className,
    };
  }

  StudentOverviewEntry copyWith({
    String? id,
    String? name,
    String? rollNo,
    String? admissionNo,
    double? academicsPct,
    double? punctualityPct,
    double? behaviourScore,
    int? combinedScore,
    String? className,
    String? category,
  }) {
    return StudentOverviewEntry(
      id: id ?? this.id,
      name: name ?? this.name,
      rollNo: rollNo ?? this.rollNo,
      admissionNo: admissionNo ?? this.admissionNo,
      academicsPct: academicsPct ?? this.academicsPct,
      punctualityPct: punctualityPct ?? this.punctualityPct,
      behaviourScore: behaviourScore ?? this.behaviourScore,
      combinedScore: combinedScore ?? this.combinedScore,
      className: className ?? this.className,
      category: category ?? this.category,
    );
  }
}
