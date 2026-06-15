class PendingTask {
  final String id;
  final String type; // 'attendance' | 'marks' | 'underperformer'
  final String priority; // 'urgent' | 'reminder'
  final String title;
  final String actionRoute;

  const PendingTask({
    required this.id,
    required this.type,
    required this.priority,
    required this.title,
    required this.actionRoute,
  });

  factory PendingTask.fromJson(Map<String, dynamic> json) {
    return PendingTask(
      id: json['id']?.toString() ?? '',
      type: json['type'] ?? 'info',
      priority: json['priority'] ?? 'info',
      title: json['title'] ?? '',
      actionRoute: json['actionRoute'] ?? '/',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type,
      'priority': priority,
      'title': title,
      'actionRoute': actionRoute,
    };
  }

  PendingTask copyWith({
    String? id,
    String? type,
    String? priority,
    String? title,
    String? actionRoute,
  }) {
    return PendingTask(
      id: id ?? this.id,
      type: type ?? this.type,
      priority: priority ?? this.priority,
      title: title ?? this.title,
      actionRoute: actionRoute ?? this.actionRoute,
    );
  }
}
