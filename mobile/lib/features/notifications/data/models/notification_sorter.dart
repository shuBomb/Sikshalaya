import 'notification_item.dart';

class NotificationSorter {
  static List<NotificationItem> sort(List<NotificationItem> items) {
    final sorted = List<NotificationItem>.from(items);
    sorted.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    return sorted;
  }
}
