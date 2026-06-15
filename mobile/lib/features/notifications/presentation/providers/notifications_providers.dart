import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/providers/core_providers.dart';
import '../../data/datasources/notifications_remote_data_source.dart';
import '../../data/repositories/notifications_repository_impl.dart';
import '../../domain/repositories/notifications_repository.dart';
import '../../data/models/app_notification_model.dart';

final notificationsRemoteDataSourceProvider = Provider<NotificationsRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return NotificationsRemoteDataSource(apiClient);
});

final notificationsRepositoryProvider = Provider<NotificationsRepository>((ref) {
  final remoteDS = ref.watch(notificationsRemoteDataSourceProvider);
  return NotificationsRepositoryImpl(remoteDS);
});

class NotificationsNotifier extends StateNotifier<List<AppNotification>> {
  final NotificationsRepository _repository;
  NotificationsNotifier(this._repository) : super([]) {
    loadNotifications();
  }

  Future<void> loadNotifications() async {
    final notifsResult = await _repository.getNotifications();
    final noticesResult = await _repository.getNotices();

    final notifs = notifsResult.fold((_) => <AppNotification>[], (list) => list);
    final notices = noticesResult.fold((_) => <SchoolNotice>[], (list) => list);

    final noticeNotifs = notices.map((n) {
      final p = switch (n.priority.toLowerCase()) {
        'urgent' => NotificationPriority.urgent,
        'reminder' => NotificationPriority.reminder,
        _ => NotificationPriority.info,
      };

      return AppNotification(
        id: 'notice_${n.id}',
        title: n.title,
        subtitle: n.body ?? 'School Notice',
        category: 'notice',
        priority: p,
        unread: false,
        timeAgo: _timeAgo(n.createdAt),
      );
    }).toList();

    state = [...notifs, ...noticeNotifs];
  }

  String _timeAgo(DateTime d) {
    final diff = DateTime.now().difference(d);
    if (diff.inDays > 0) return '${diff.inDays}d';
    if (diff.inHours > 0) return '${diff.inHours}h';
    return '${diff.inMinutes}m';
  }
}

final notificationsProvider = StateNotifierProvider<NotificationsNotifier, List<AppNotification>>((ref) {
  final repository = ref.watch(notificationsRepositoryProvider);
  return NotificationsNotifier(repository);
});
