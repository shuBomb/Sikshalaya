import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sikshalaya/core/providers/core_providers.dart';
import 'package:sikshalaya/features/notifications/data/models/notification_sync_service.dart';
import '../../../parent/presentation/providers/parent_providers.dart';
import '../../presentation/providers/notifications_providers.dart';

class NotificationRefreshCoordinator {
  static Future<void> refresh(WidgetRef ref, {required bool isParent}) async {
    final prefs = ref.read(sharedPreferencesServiceProvider);
    await NotificationSyncService.clearCache(isParent: isParent, cache: prefs);

    if (isParent) {
      ref.invalidate(parentNotificationsProvider);
      ref.invalidate(parentUnreadNotificationsCountProvider);
      await Future.wait<dynamic>([
        ref.read(parentNotificationsProvider.future),
        ref.read(parentUnreadNotificationsCountProvider.future),
      ]);
    } else {
      ref.invalidate(notificationsProvider);
      ref.invalidate(teacherUnreadCountProvider);
      await Future.wait<dynamic>([
        ref.read(notificationsProvider.future),
        ref.read(teacherUnreadCountProvider.future),
      ]);
    }
  }
}
