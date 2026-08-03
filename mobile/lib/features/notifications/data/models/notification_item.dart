import 'package:intl/intl.dart';

enum NotificationPriority { urgent, reminder, parent, info }

class NotificationItem {
  final dynamic id;
  final String type; // 'notice' | 'notification'
  final String title;
  final String body;
  final String category; // 'underperformer' | 'attendance' | etc.
  final DateTime createdAt;
  final bool isRead;
  final String? actionUrl;
  final dynamic priority;

  // Source Metadata
  final String sourceTable; // 'notifications' | 'notices'
  final String sourceRole;  // 'teacher' | 'parent'

  // Future FCM fields
  final String? sourceType;
  final String? sourceId;
  final String? deepLink;

  const NotificationItem({
    required this.id,
    this.type = 'notification',
    required this.title,
    this.body = '',
    this.category = 'info',
    required this.createdAt,
    bool? isRead,
    bool? read,
    this.actionUrl,
    this.priority = NotificationPriority.info,
    this.sourceTable = 'notifications',
    this.sourceRole = 'parent',
    this.sourceType,
    this.sourceId,
    this.deepLink,
  })  : isRead = isRead ?? read ?? false;

  bool get unread => !isRead;
  bool get read => isRead;
  String get subtitle => body;

  NotificationPriority get priorityEnum {
    if (priority is NotificationPriority) return priority as NotificationPriority;
    final str = priority?.toString().toLowerCase() ?? 'info';
    switch (str) {
      case 'urgent':
      case 'high':
        return NotificationPriority.urgent;
      case 'reminder':
        return NotificationPriority.reminder;
      case 'parent':
        return NotificationPriority.parent;
      default:
        return NotificationPriority.info;
    }
  }

  String get timeAgo {
    final diff = DateTime.now().difference(createdAt);
    if (diff.inMinutes < 60) {
      return '${diff.inMinutes}m';
    } else if (diff.inHours < 24) {
      return '${diff.inHours}h';
    } else {
      return '${diff.inDays}d';
    }
  }

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    final priorityVal = json['priority'] ?? 'info';

    // Determine type
    final typeVal = json['type']?.toString() ?? 'notification';

    // Parse createdAt
    final createdVal = json['createdAt'];
    DateTime parsedDate;
    if (createdVal is String) {
      parsedDate = DateTime.tryParse(createdVal) ?? DateTime.now();
    } else if (createdVal is DateTime) {
      parsedDate = createdVal;
    } else {
      parsedDate = DateTime.now();
    }

    // Determine isRead
    final isReadVal = json['isRead'] as bool? ?? json['read'] as bool? ?? false;

    // Determine sourceTable
    final sourceTableVal = json['sourceTable']?.toString() ??
        (typeVal == 'notice' ? 'notices' : 'notifications');

    // Determine sourceRole
    final sourceRoleVal = json['sourceRole']?.toString() ?? 'parent';

    return NotificationItem(
      id: json['id'] ?? '0',
      type: typeVal,
      title: json['title']?.toString() ?? '',
      body: json['body']?.toString() ?? json['subtitle']?.toString() ?? json['message']?.toString() ?? '',
      category: json['category']?.toString() ?? json['type']?.toString() ?? 'info',
      createdAt: parsedDate,
      isRead: isReadVal,
      actionUrl: json['actionUrl']?.toString(),
      priority: priorityVal,
      sourceTable: sourceTableVal,
      sourceRole: sourceRoleVal,
      sourceType: json['sourceType']?.toString(),
      sourceId: json['sourceId']?.toString(),
      deepLink: json['deepLink']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'type': type,
      'title': title,
      'body': body,
      'category': category,
      'createdAt': createdAt.toIso8601String(),
      'isRead': isRead,
      'read': isRead,
      'actionUrl': actionUrl,
      'priority': priority is NotificationPriority ? (priority as NotificationPriority).toString().split('.').last : priority.toString(),
      'sourceTable': sourceTable,
      'sourceRole': sourceRole,
      'sourceType': sourceType,
      'sourceId': sourceId,
      'deepLink': deepLink,
    };
  }

  NotificationItem copyWith({
    dynamic id,
    String? type,
    String? title,
    String? body,
    String? category,
    DateTime? createdAt,
    bool? isRead,
    String? actionUrl,
    NotificationPriority? priority,
    String? sourceTable,
    String? sourceRole,
    String? sourceType,
    String? sourceId,
    String? deepLink,
  }) {
    return NotificationItem(
      id: id ?? this.id,
      type: type ?? this.type,
      title: title ?? this.title,
      body: body ?? this.body,
      category: category ?? this.category,
      createdAt: createdAt ?? this.createdAt,
      isRead: isRead ?? this.isRead,
      actionUrl: actionUrl ?? this.actionUrl,
      priority: priority ?? this.priority,
      sourceTable: sourceTable ?? this.sourceTable,
      sourceRole: sourceRole ?? this.sourceRole,
      sourceType: sourceType ?? this.sourceType,
      sourceId: sourceId ?? this.sourceId,
      deepLink: deepLink ?? this.deepLink,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is NotificationItem &&
          id == other.id &&
          type == other.type &&
          title == other.title &&
          body == other.body &&
          category == other.category &&
          createdAt == other.createdAt &&
          isRead == other.isRead &&
          actionUrl == other.actionUrl &&
          priority == other.priority &&
          sourceTable == other.sourceTable &&
          sourceRole == other.sourceRole &&
          sourceType == other.sourceType &&
          sourceId == other.sourceId &&
          deepLink == other.deepLink;

  @override
  int get hashCode =>
      id.hashCode ^
      type.hashCode ^
      title.hashCode ^
      body.hashCode ^
      category.hashCode ^
      createdAt.hashCode ^
      isRead.hashCode ^
      actionUrl.hashCode ^
      priority.hashCode ^
      sourceTable.hashCode ^
      sourceRole.hashCode ^
      sourceType.hashCode ^
      sourceId.hashCode ^
      deepLink.hashCode;
}
