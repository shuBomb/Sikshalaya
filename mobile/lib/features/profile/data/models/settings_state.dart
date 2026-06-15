class SettingsState {
  final bool notificationsEnabled;
  final String language;
  final bool syncWifiOnly;
  final bool offlineMode;

  const SettingsState({
    this.notificationsEnabled = true,
    this.language = 'English',
    this.syncWifiOnly = true,
    this.offlineMode = false,
  });

  SettingsState copyWith({
    bool? notificationsEnabled,
    String? language,
    bool? syncWifiOnly,
    bool? offlineMode,
  }) {
    return SettingsState(
      notificationsEnabled: notificationsEnabled ?? this.notificationsEnabled,
      language: language ?? this.language,
      syncWifiOnly: syncWifiOnly ?? this.syncWifiOnly,
      offlineMode: offlineMode ?? this.offlineMode,
    );
  }
}
