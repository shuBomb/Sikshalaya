import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../../../core/providers/core_providers.dart';
import '../../data/datasources/profile_remote_data_source.dart';
import '../../data/models/settings_state.dart';
import '../../data/repositories/profile_repository_impl.dart';
import '../../domain/repositories/profile_repository.dart';

final profileRemoteDataSourceProvider = Provider<ProfileRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return ProfileRemoteDataSource(apiClient);
});

final profileRepositoryProvider = Provider<ProfileRepository>((ref) {
  final remoteDS = ref.watch(profileRemoteDataSourceProvider);
  return ProfileRepositoryImpl(remoteDS);
});

final teacherPerformanceSummaryProvider = FutureProvider<Map<String, dynamic>?>((ref) async {
  final repo = ref.watch(profileRepositoryProvider);
  final result = await repo.getPerformanceSummary();
  return result.fold(
    (failure) => throw failure,
    (summary) => summary,
  );
});

class SettingsNotifier extends StateNotifier<SettingsState> {
  SettingsNotifier() : super(const SettingsState()) {
    _loadSettings();
  }

  Future<void> _loadSettings() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      state = SettingsState(
        notificationsEnabled: prefs.getBool('notificationsEnabled') ?? true,
        language: prefs.getString('language') ?? 'English',
        syncWifiOnly: prefs.getBool('syncWifiOnly') ?? true,
        offlineMode: prefs.getBool('offlineMode') ?? false,
      );
    } catch (_) {}
  }

  Future<void> setNotificationsEnabled(bool value) async {
    state = state.copyWith(notificationsEnabled: value);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('notificationsEnabled', value);
  }

  Future<void> setLanguage(String value) async {
    state = state.copyWith(language: value);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('language', value);
  }

  Future<void> setSyncWifiOnly(bool value) async {
    state = state.copyWith(syncWifiOnly: value);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('syncWifiOnly', value);
  }

  Future<void> setOfflineMode(bool value) async {
    state = state.copyWith(offlineMode: value);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('offlineMode', value);
  }
}

final settingsProvider = StateNotifierProvider<SettingsNotifier, SettingsState>((ref) {
  return SettingsNotifier();
});
