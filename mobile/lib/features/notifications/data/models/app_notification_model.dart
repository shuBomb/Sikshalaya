enum NotificationPriority { urgent, reminder, parent, info }

class AppNotification {
  final String id;
  final String title;
  final String subtitle;
  final String category; // underperformer | attendance_overdue | marks_due | parent_message | chapter_scheduled
  final NotificationPriority priority;
  final bool unread;
  final String timeAgo;

  const AppNotification({
    required this.id,
    required this.title,
    required this.subtitle,
    required this.category,
    required this.priority,
    required this.unread,
    required this.timeAgo,
  });

  factory AppNotification.fromJson(Map<String, dynamic> json) {
    final priorityStr = json['priority'] ?? 'info';
    NotificationPriority priorityVal;
    switch (priorityStr) {
      case 'urgent': priorityVal = NotificationPriority.urgent; break;
      case 'reminder': priorityVal = NotificationPriority.reminder; break;
      case 'parent': priorityVal = NotificationPriority.parent; break;
      default: priorityVal = NotificationPriority.info;
    }
    
    // Calculate nice time ago
    String timeAgo = '10m';
    if (json['createdAt'] != null) {
      try {
        final created = DateTime.parse(json['createdAt']);
        final diff = DateTime.now().difference(created);
        if (diff.inMinutes < 60) {
          timeAgo = '${diff.inMinutes}m';
        } else if (diff.inHours < 24) {
          timeAgo = '${diff.inHours}h';
        } else {
          timeAgo = '${diff.inDays}d';
        }
      } catch (_) {}
    }

    return AppNotification(
      id: json['id']?.toString() ?? '',
      title: json['title'] ?? '',
      subtitle: json['body'] ?? '',
      category: json['category'] ?? 'info',
      priority: priorityVal,
      unread: !(json['isRead'] ?? false),
      timeAgo: timeAgo,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'body': subtitle,
      'category': category,
      'priority': priority.name,
      'isRead': !unread,
    };
  }

  AppNotification copyWith({
    String? id,
    String? title,
    String? subtitle,
    String? category,
    NotificationPriority? priority,
    bool? unread,
    String? timeAgo,
  }) {
    return AppNotification(
      id: id ?? this.id,
      title: title ?? this.title,
      subtitle: subtitle ?? this.subtitle,
      category: category ?? this.category,
      priority: priority ?? this.priority,
      unread: unread ?? this.unread,
      timeAgo: timeAgo ?? this.timeAgo,
    );
  }
}

class SchoolNotice {
  final String id;
  final String title;
  final String? body;
  final String priority; // 'urgent' | 'info' | 'reminder'
  final String audience;
  final DateTime createdAt;

  const SchoolNotice({
    required this.id,
    required this.title,
    this.body,
    required this.priority,
    required this.audience,
    required this.createdAt,
  });

  factory SchoolNotice.fromJson(Map<String, dynamic> json) {
    return SchoolNotice(
      id: json['id']?.toString() ?? '',
      title: json['title'] ?? '',
      body: json['body'] as String?,
      priority: json['priority'] ?? 'info',
      audience: json['audience'] ?? 'All teachers',
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt']) ?? DateTime.now()
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'body': body,
      'priority': priority,
      'audience': audience,
      'createdAt': createdAt.toIso8601String(),
    };
  }
}
