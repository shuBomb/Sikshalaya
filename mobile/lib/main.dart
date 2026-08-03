import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'app.dart';
import 'core/providers/core_providers.dart';
import 'core/services/local_notification_service.dart';
import 'core/services/fcm_service.dart';

@pragma('vm:entry-point')
Future<void> _firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  await Firebase.initializeApp();
}

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Initialize Firebase using native assets (google-services.json & GoogleService-Info.plist)
  await Firebase.initializeApp();
  
  // Register background push message listener
  FirebaseMessaging.onBackgroundMessage(_firebaseMessagingBackgroundHandler);

  // Initialize local notifications service
  await LocalNotificationService.initialize();

  // Initialize Hive for offline caching
  await Hive.initFlutter();
  await Hive.openBox('parent_finance_cache');

  final sharedPrefs = await SharedPreferences.getInstance();

  final container = ProviderContainer(
    overrides: [
      sharedPreferencesProvider.overrideWithValue(sharedPrefs),
    ],
  );

  // Start FCM listening and sync services
  await container.read(fcmServiceProvider).initialize();

  runApp(
    UncontrolledProviderScope(
      container: container,
      child: const SikshalayaApp(),
    ),
  );
}

class SikshalayaApp extends StatelessWidget {
  const SikshalayaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const App();
  }
}

