import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/config/theme.dart';
import '../../../../features/auth/presentation/providers/auth_providers.dart';
import '../providers/profile_providers.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  bool _isDeleting = false;

  Future<void> _handleDeleteAccount(dynamic user) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: const Row(
          children: [
            Icon(Icons.warning_amber_rounded, color: AppColors.red, size: 24),
            SizedBox(width: 8),
            Text('Request Deletion', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          ],
        ),
        content: Text(
          'Are you sure you want to request account deletion?\n\n'
          'This will send an official request to your Branch Principal '
          '(${user.principalName ?? 'Principal'}) at ${user.principalEmail ?? 'N/A'} '
          'and the System Administrator to delete your account.\n\n'
          'This action is irreversible.',
          style: const TextStyle(fontSize: 13, height: 1.4),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel', style: TextStyle(color: AppColors.muted)),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(context, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.red,
              elevation: 0,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
            ),
            child: const Text('Submit Request', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    setState(() => _isDeleting = true);

    final result = await ref.read(profileRepositoryProvider).requestAccountDeletion();

    if (!mounted) return;
    setState(() => _isDeleting = false);

    result.fold(
      (failure) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(failure.message),
            backgroundColor: AppColors.red,
          ),
        );
      },
      (success) {
        if (success) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Account deletion request submitted. Logging you out...'),
              backgroundColor: AppColors.green,
            ),
          );
          ref.read(authSessionProvider.notifier).logout();
          context.go('/login');
        } else {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Failed to submit deletion request. Please try again.'),
              backgroundColor: AppColors.red,
            ),
          );
        }
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(currentUserProvider);
    final settings = ref.watch(settingsProvider);
    final settingsNotifier = ref.read(settingsProvider.notifier);

    return Scaffold(
      appBar: AppBar(title: const Text('Profile', style: TextStyle(fontWeight: FontWeight.w700))),
      body: Stack(
        children: [
          ListView(
            padding: const EdgeInsets.all(16),
            children: [
              Card(
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Row(
                    children: [
                      CircleAvatar(radius: 30, child: Text(user.name != null && user.name!.isNotEmpty ? user.name![0] : 'T')),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(user.name ?? '', style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 6),
                            Text(user.email ?? ''),
                            const SizedBox(height: 6),
                            Text(user.branch ?? '', style: const TextStyle(color: Colors.black54)),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 20),
              const Text('School Administration', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.ink)),
              const SizedBox(height: 12),
              Card(
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: Column(
                    children: [
                      ListTile(
                        dense: true,
                        leading: CircleAvatar(
                          radius: 16,
                          backgroundColor: AppColors.blue.withOpacity(0.12),
                          child: const Icon(Icons.person, color: AppColors.blue, size: 16),
                        ),
                        title: Text('Branch Principal (${user.branch ?? ""})', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: AppColors.ink)),
                        subtitle: Text('${user.principalName ?? 'Not Assigned'}\n${user.principalEmail ?? 'N/A'}', style: const TextStyle(fontSize: 10, color: AppColors.muted)),
                        isThreeLine: true,
                      ),
                      const Divider(height: 1, color: AppColors.lineFaint),
                      ListTile(
                        dense: true,
                        leading: CircleAvatar(
                          radius: 16,
                          backgroundColor: AppColors.green.withOpacity(0.12),
                          child: const Icon(Icons.admin_panel_settings, color: AppColors.green, size: 16),
                        ),
                        title: const Text('Super Administrator (All Branches)', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: AppColors.ink)),
                        subtitle: Text('${user.superAdminName ?? 'System Admin'}\n${user.superAdminEmail ?? 'admin@shikshalaya.in'}', style: const TextStyle(fontSize: 10, color: AppColors.muted)),
                        isThreeLine: true,
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 20),
              const Text('Performance Report', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.ink)),
              const SizedBox(height: 12),
              ref.watch(teacherPerformanceSummaryProvider).when(
                loading: () => const Center(child: Padding(padding: EdgeInsets.all(16), child: CircularProgressIndicator())),
                error: (err, stack) => const Card(child: Padding(padding: EdgeInsets.all(16), child: Text('Failed to load performance report.'))),
                data: (data) {
                  if (data == null || data['logs'] == null || (data['logs'] as List).isEmpty) {
                    return const Card(
                      child: Padding(
                        padding: EdgeInsets.all(16),
                        child: Text('No performance ratings logged yet by the administration.', style: TextStyle(color: AppColors.muted, fontSize: 13)),
                      ),
                    );
                  }

                  final avg = (data['averageScore'] as num?)?.toDouble() ?? 0.0;
                  final logs = data['logs'] as List;

                  Color badgeColor = AppColors.red;
                  if (avg >= 8.0) {
                    badgeColor = AppColors.green;
                  } else if (avg >= 6.0) {
                    badgeColor = AppColors.yellow;
                  }

                  return Card(
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Text(
                                'Average Performance Score',
                                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                decoration: BoxDecoration(
                                  color: badgeColor.withOpacity(0.1),
                                  borderRadius: BorderRadius.circular(8),
                                  border: Border.all(color: badgeColor, width: 1.5),
                                ),
                                child: Text(
                                  '$avg / 10.0',
                                  style: TextStyle(
                                    color: badgeColor,
                                    fontWeight: FontWeight.bold,
                                    fontSize: 13,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 16),
                          const Divider(height: 1, color: AppColors.lineFaint),
                          const SizedBox(height: 12),
                          const Text(
                            'Recent Performance Logs',
                            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12, color: AppColors.ink),
                          ),
                          const SizedBox(height: 8),
                          ListView.separated(
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                            itemCount: logs.length > 5 ? 5 : logs.length,
                            separatorBuilder: (context, index) => const Divider(height: 16, color: AppColors.lineFaint),
                            itemBuilder: (context, index) {
                              final log = logs[index] as Map<String, dynamic>;
                              final dateStr = log['date']?.toString() ?? '';
                              final category = log['category']?.toString() ?? 'General';
                              final remark = log['remark']?.toString() ?? '';
                              final score = log['score']?.toString() ?? '0';

                              return Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        category,
                                        style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12, color: AppColors.ink),
                                      ),
                                      Text(
                                        '$score/10',
                                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12, color: AppColors.blue),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text(
                                        dateStr,
                                        style: const TextStyle(fontSize: 10, color: AppColors.muted),
                                      ),
                                      Text(
                                        'Logged by: ${log['logger']?['name'] ?? 'Principal'}',
                                        style: const TextStyle(fontSize: 10, color: AppColors.muted),
                                      ),
                                    ],
                                  ),
                                  if (remark.isNotEmpty) ...[
                                    const SizedBox(height: 6),
                                    Container(
                                      padding: const EdgeInsets.all(8),
                                      width: double.infinity,
                                      decoration: BoxDecoration(
                                        color: Colors.grey[50],
                                        borderRadius: BorderRadius.circular(6),
                                        border: Border.all(color: Colors.grey[200]!),
                                      ),
                                      child: Text(
                                        remark,
                                        style: TextStyle(fontSize: 11, fontStyle: FontStyle.italic, color: Colors.grey[800]),
                                      ),
                                    ),
                                  ],
                                ],
                              );
                            },
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
              const SizedBox(height: 20),
              const Text('Account settings', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppColors.ink)),
              const SizedBox(height: 12),
              _SettingsSwitchTile(
                title: 'Notifications',
                subtitle: 'Manage alerts and push preferences',
                value: settings.notificationsEnabled,
                onChanged: (val) => settingsNotifier.setNotificationsEnabled(val),
              ),
              _SettingsTile(
                title: 'Language',
                subtitle: 'Selected: ${settings.language}',
                onTap: () {
                  showDialog(
                    context: context,
                    builder: (context) => AlertDialog(
                      title: const Text('Select Language', style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold)),
                      content: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          ListTile(
                            title: const Text('English'),
                            trailing: settings.language == 'English' ? const Icon(Icons.check, color: Colors.blue) : null,
                            onTap: () {
                              settingsNotifier.setLanguage('English');
                              Navigator.pop(context);
                            },
                          ),
                          ListTile(
                            title: const Text('हिंदी (Hindi)'),
                            trailing: settings.language == 'Hindi' ? const Icon(Icons.check, color: Colors.blue) : null,
                            onTap: () {
                              settingsNotifier.setLanguage('Hindi');
                              Navigator.pop(context);
                            },
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
              _SettingsTile(title: 'Help & Support', subtitle: 'Read FAQ or contact support', onTap: () {}),
              _SettingsTile(
                title: 'Delete account',
                subtitle: 'Request principal to deactivate or delete account',
                titleColor: AppColors.red,
                trailingIcon: const Icon(Icons.warning_amber_rounded, size: 16, color: AppColors.red),
                onTap: () => _handleDeleteAccount(user),
              ),
              _SettingsTile(
                title: 'Sign out',
                subtitle: 'Logout from this device',
                onTap: () async {
                  await ref.read(authSessionProvider.notifier).logout();
                  if (context.mounted) {
                    context.go('/login');
                  }
                },
              ),
            ],
          ),
          if (_isDeleting)
            Container(
              color: Colors.black.withOpacity(0.35),
              child: const Center(
                child: Card(
                  elevation: 8,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(16))),
                  child: Padding(
                    padding: EdgeInsets.symmetric(horizontal: 32, vertical: 24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        CircularProgressIndicator(color: AppColors.red),
                        SizedBox(height: 16),
                        Text(
                          'Submitting deletion request...',
                          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _SettingsTile extends StatelessWidget {
  const _SettingsTile({
    required this.title,
    required this.subtitle,
    required this.onTap,
    this.titleColor,
    this.trailingIcon = const Icon(Icons.chevron_right, size: 16),
  });
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final Color? titleColor;
  final Widget trailingIcon;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: ListTile(
        title: Text(title, style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13, color: titleColor)),
        subtitle: Text(subtitle, style: const TextStyle(fontSize: 10, color: Colors.black54)),
        trailing: trailingIcon,
        onTap: onTap,
      ),
    );
  }
}

class _SettingsSwitchTile extends StatelessWidget {
  const _SettingsSwitchTile({
    required this.title,
    required this.subtitle,
    required this.value,
    required this.onChanged,
  });

  final String title;
  final String subtitle;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: SwitchListTile(
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
        subtitle: Text(subtitle, style: const TextStyle(fontSize: 10, color: Colors.black54)),
        value: value,
        onChanged: onChanged,
        activeColor: Colors.blue,
      ),
    );
  }
}

