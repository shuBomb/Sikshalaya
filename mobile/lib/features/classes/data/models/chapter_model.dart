class Chapter {
  final String id;
  final int number;
  final String name;
  final String subject;
  final int periods;
  final bool hasChapterTest;
  final String status; // upcoming | in_progress | done

  const Chapter({
    required this.id,
    required this.number,
    required this.name,
    this.subject = 'General',
    required this.periods,
    this.hasChapterTest = true,
    this.status = 'upcoming',
  });

  factory Chapter.fromJson(Map<String, dynamic> json) {
    return Chapter(
      id: json['id']?.toString() ?? '',
      number: json['chapterNumber'] ?? 1,
      name: json['name'] ?? '',
      subject: json['subjectId']?.toString() ?? 'General',
      periods: json['periods'] ?? 0,
      hasChapterTest: json['hasChapterTest'] ?? false,
      status: json['status'] ?? 'upcoming',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'chapterNumber': number,
      'name': name,
      'subjectId': subject,
      'periods': periods,
      'hasChapterTest': hasChapterTest,
      'status': status,
    };
  }

  Chapter copyWith({
    String? id,
    int? number,
    String? name,
    String? subject,
    int? periods,
    bool? hasChapterTest,
    String? status,
  }) {
    return Chapter(
      id: id ?? this.id,
      number: number ?? this.number,
      name: name ?? this.name,
      subject: subject ?? this.subject,
      periods: periods ?? this.periods,
      hasChapterTest: hasChapterTest ?? this.hasChapterTest,
      status: status ?? this.status,
    );
  }
}
