import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../network/api_client.dart';
import '../network/dio_client.dart';
import '../services/shared_preferences_service.dart';

final sharedPreferencesProvider = Provider<SharedPreferences>((ref) {
  throw UnimplementedError('SharedPreferences must be overridden in main.dart');
});

final sharedPreferencesServiceProvider = Provider<SharedPreferencesService>((ref) {
  final prefs = ref.watch(sharedPreferencesProvider);
  return SharedPreferencesService(prefs);
});

final dioClientProvider = Provider<DioClient>((ref) {
  final sharedPrefs = ref.watch(sharedPreferencesServiceProvider);
  return DioClient(sharedPrefs);
});

final apiClientProvider = Provider<ApiClient>((ref) {
  final dioClient = ref.watch(dioClientProvider);
  return ApiClient(dioClient);
});

final demoBannerProvider = StateProvider<String?>((ref) => null);

