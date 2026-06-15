class BehaviourLog {
  final String id;
  final String studentId;
  final String teacherId;
  final String preset; // Helpful | Leadership | Homework incomplete | Late arrival | Disruptive | Custom
  final String kind; // '+' or '-'
  final DateTime loggedAt;

  const BehaviourLog({
    required this.id,
    required this.studentId,
    required this.teacherId,
    required this.preset,
    required this.kind,
    required this.loggedAt,
  });

  factory BehaviourLog.fromJson(Map<String, dynamic> json) {
    final kindRaw = json['kind'] ?? 'positive';
    return BehaviourLog(
      id: json['id']?.toString() ?? '',
      studentId: json['studentId']?.toString() ?? '',
      teacherId: json['loggedBy']?.toString() ?? '',
      preset: json['preset']?.toString() ?? 'Custom',
      kind: kindRaw == 'positive' ? '+' : '-',
      loggedAt: json['createdAt'] != null
          ? DateTime.parse(json['createdAt'])
          : (json['date'] != null ? DateTime.parse(json['date']) : DateTime.now()),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'studentId': studentId,
      'loggedBy': teacherId,
      'preset': preset,
      'kind': kind == '+' ? 'positive' : 'negative',
      'createdAt': loggedAt.toIso8601String(),
    };
  }

  BehaviourLog copyWith({
    String? id,
    String? studentId,
    String? teacherId,
    String? preset,
    String? kind,
    DateTime? loggedAt,
  }) {
    return BehaviourLog(
      id: id ?? this.id,
      studentId: studentId ?? this.studentId,
      teacherId: teacherId ?? this.teacherId,
      preset: preset ?? this.preset,
      kind: kind ?? this.kind,
      loggedAt: loggedAt ?? this.loggedAt,
    );
  }
}
