class ChildAssessmentDetailModel {
  final int markId;
  final int assessmentId;
  final String title;
  final String subjectId;
  final String type; // 'exam', 'quiz', 'assignment'
  final DateTime conductedOn;
  final dynamic marksObtained; // num or String ("Absent")
  final double maxMarks;
  final double passMarks;
  final bool isAbsent;
  final bool passed;
  final double? percentage;
  final String? note;

  const ChildAssessmentDetailModel({
    required this.markId,
    required this.assessmentId,
    required this.title,
    required this.subjectId,
    required this.type,
    required this.conductedOn,
    required this.marksObtained,
    required this.maxMarks,
    required this.passMarks,
    required this.isAbsent,
    required this.passed,
    this.percentage,
    this.note,
  });

  factory ChildAssessmentDetailModel.fromJson(Map<String, dynamic> json) {
    return ChildAssessmentDetailModel(
      markId: json['markId'] as int? ?? 0,
      assessmentId: json['assessmentId'] as int? ?? 0,
      title: json['title'] as String? ?? '',
      subjectId: json['subjectId']?.toString() ?? '',
      type: json['type'] as String? ?? 'assessment',
      conductedOn: json['conductedOn'] != null
          ? DateTime.tryParse(json['conductedOn'] as String) ?? DateTime.now()
          : DateTime.now(),
      marksObtained: json['marksObtained'],
      maxMarks: (json['maxMarks'] as num? ?? 100).toDouble(),
      passMarks: (json['passMarks'] as num? ?? 0).toDouble(),
      isAbsent: json['isAbsent'] as bool? ?? false,
      passed: json['passed'] as bool? ?? false,
      percentage: json['percentage'] != null ? (json['percentage'] as num).toDouble() : null,
      note: json['note'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'markId': markId,
      'assessmentId': assessmentId,
      'title': title,
      'subjectId': subjectId,
      'type': type,
      'conductedOn': conductedOn.toIso8601String(),
      'marksObtained': marksObtained,
      'maxMarks': maxMarks,
      'passMarks': passMarks,
      'isAbsent': isAbsent,
      'passed': passed,
      'percentage': percentage,
      'note': note,
    };
  }
}
