import 'dart:io';
import 'dart:math';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../config/routes/app_routes.dart';
import '../constants/api_constants.dart';
import '../providers/core_providers.dart';
import '../services/local_notification_service.dart';
import '../../features/parent/presentation/providers/parent_providers.dart';
import '../../features/notifications/presentation/providers/notifications_providers.dart';
import '../../features/notifications/data/models/notification_sync_service.dart';

final fcmServiceProvider = Provider<FcmService>((ref) {
  return FcmService(ref);
});

class FcmService {
  final Ref _ref;
  FcmService(this._ref);

  static const String _keyDeviceId = 'fcm_device_id';

  Future<void> initialize() async {
    // 1. Request notification permission
    final messaging = FirebaseMessaging.instance;
    await messaging.requestPermission(
      alert: true,
      badge: true,
      sound: true,
    );

    // 2. Set foreground presentation options
    await messaging.setForegroundNotificationPresentationOptions(
      alert: true,
      badge: true,
      sound: true,
    );

    // 3. Get initial token and register
    try {
      final token = await messaging.getToken();
      if (token != null) {
        await registerToken(token);
      }
    } catch (_) {}

    // 4. Token refresh listener
    messaging.onTokenRefresh.listen((newToken) async {
      await registerToken(newToken);
    });

    // 5. Handle foreground notifications
    FirebaseMessaging.onMessage.listen((RemoteMessage message) {
      final title = message.notification?.title ?? '';
      final body = message.notification?.body ?? '';
      final actionUrl = message.data['actionUrl'] ?? '';

      // Render Heads-up banner using local notifications service
      LocalNotificationService.showNotification(
        id: message.hashCode,
        title: title,
        body: body,
        payload: actionUrl,
      );

      // Refresh in-app list/badge providers instantly
      refreshNotificationProviders();
    });

    // 6. Handle click on notification from background
    FirebaseMessaging.onMessageOpenedApp.listen((RemoteMessage message) {
      final actionUrl = message.data['actionUrl'] ?? '';
      if (actionUrl.isNotEmpty) {
        AppRouter.router.push(actionUrl);
      }
    });

    // 7. Handle click on notification from terminated state
    messaging.getInitialMessage().then((RemoteMessage? message) {
      if (message != null) {
        final actionUrl = message.data['actionUrl'] ?? '';
        if (actionUrl.isNotEmpty) {
          Future.delayed(const Duration(milliseconds: 800), () {
            AppRouter.router.push(actionUrl);
          });
        }
      }
    });
  }

  Future<void> registerToken(String token) async {
    final prefs = _ref.read(sharedPreferencesServiceProvider);
    final isLoggedIn = prefs.getToken() != null;
    if (!isLoggedIn) return;

    try {
      final apiClient = _ref.read(apiClientProvider);
      final deviceId = await _getOrCreateDeviceId();
      final deviceType = Platform.isAndroid ? 'android' : 'ios';

      await apiClient.post(
        ApiConstants.registerToken,
        data: {
          'token': token,
          'deviceType': deviceType,
          'deviceId': deviceId,
        },
      );
    } catch (_) {}
  }

  Future<void> unregisterToken() async {
    try {
      final token = await FirebaseMessaging.instance.getToken();
      if (token != null) {
        final apiClient = _ref.read(apiClientProvider);
        await apiClient.post(
          ApiConstants.unregisterToken,
          data: {'token': token},
        );
      }
    } catch (_) {}

    try {
      await FirebaseMessaging.instance.deleteToken();
    } catch (_) {}
  }

  Future<void> refreshNotificationProviders() async {
    final prefs = _ref.read(sharedPreferencesServiceProvider);
    final loginType = prefs.getLoginType();

    if (loginType == 'parent') {
      await NotificationSyncService.clearCache(isParent: true, cache: prefs);
      _ref.invalidate(parentNotificationsProvider);
      _ref.invalidate(parentUnreadNotificationsCountProvider);
    } else if (loginType == 'teacher') {
      await NotificationSyncService.clearCache(isParent: false, cache: prefs);
      _ref.invalidate(notificationsProvider);
      _ref.invalidate(teacherUnreadCountProvider);
    }
  }

  Future<String> _getOrCreateDeviceId() async {
    final prefs = _ref.read(sharedPreferencesProvider);
    String? deviceId = prefs.getString(_keyDeviceId);
    if (deviceId == null) {
      deviceId = _generateUuidV4();
      await prefs.setString(_keyDeviceId, deviceId);
    }
    return deviceId;
  }

  String _generateUuidV4() {
    final random = Random();
    final values = List<int>.generate(16, (i) => random.nextInt(256));
    values[6] = (values[6] & 0x0f) | 0x40; // UUID Version 4
    values[8] = (values[8] & 0x3f) | 0x80; // UUID Variant IETF
    final hex = values.map((b) => b.toRadixString(16).padLeft(2, '0')).toList();
    return '${hex.sublist(0, 4).join()}-${hex.sublist(4, 6).join()}-${hex.sublist(6, 8).join()}-${hex.sublist(8, 10).join()}-${hex.sublist(10, 16).join()}';
  }
}
