class Assessment {
  final String id;
  final String title;
  final String type; // chapter_test | class_test | unit_test | term_exam
  final String status; // draft | scheduled | active | completed | published
  final int maxMarks;
  final int passMarks;
  final String subject;
  final String classSection;

  const Assessment({
    required this.id,
    required this.title,
    required this.type,
    required this.status,
    required this.maxMarks,
    required this.passMarks,
    required this.subject,
    required this.classSection,
  });

  factory Assessment.fromJson(Map<String, dynamic> json) {
    return Assessment(
      id: json['id']?.toString() ?? '',
      title: json['title'] ?? '',
      type: json['type'] ?? 'class_test',
      status: json['status'] ?? 'draft',
      maxMarks: json['maxMarks'] ?? 0,
      passMarks: json['passMarks'] ?? 0,
      subject: json['subjectId'] ?? 'General',
      classSection: '${json['classNum'] ?? ''}-${json['section'] ?? ''}',
    );
  }

  Map<String, dynamic> toJson() {
    final parts = classSection.split('-');
    return {
      'id': id,
      'title': title,
      'type': type,
      'status': status,
      'maxMarks': maxMarks,
      'passMarks': passMarks,
      'subjectId': subject,
      'classNum': parts.isNotEmpty ? parts[0] : '',
      'section': parts.length > 1 ? parts[1] : '',
    };
  }

  Assessment copyWith({
    String? id,
    String? title,
    String? type,
    String? status,
    int? maxMarks,
    int? passMarks,
    String? subject,
    String? classSection,
  }) {
    return Assessment(
      id: id ?? this.id,
      title: title ?? this.title,
      type: type ?? this.type,
      status: status ?? this.status,
      maxMarks: maxMarks ?? this.maxMarks,
      passMarks: passMarks ?? this.passMarks,
      subject: subject ?? this.subject,
      classSection: classSection ?? this.classSection,
    );
  }
}
