import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/config/theme.dart';
import '../providers/notifications_providers.dart';
import '../../data/models/app_notification_model.dart';
import '../../data/models/notification_refresh_coordinator.dart';
import '../widgets/notice_detail_dialog.dart';

class NotificationCenterScreen extends ConsumerStatefulWidget {
  const NotificationCenterScreen({super.key});

  @override
  ConsumerState<NotificationCenterScreen> createState() =>
      _NotificationCenterScreenState();
}

class _NotificationCenterScreenState
    extends ConsumerState<NotificationCenterScreen> {
  NotificationPriority? _filter;

  static Color _priorityColor(NotificationPriority p) => switch (p) {
        NotificationPriority.urgent => AppColors.red,
        NotificationPriority.reminder => AppColors.yellow,
        NotificationPriority.parent => AppColors.blue,
        NotificationPriority.info => AppColors.muted,
      };

  static String _priorityLabel(NotificationPriority p) => switch (p) {
        NotificationPriority.urgent => 'URGENT',
        NotificationPriority.reminder => 'REMINDER',
        NotificationPriority.parent => 'PARENT',
        NotificationPriority.info => 'INFO',
      };

  static String _priorityIcon(NotificationPriority p) => switch (p) {
        NotificationPriority.urgent => '!',
        NotificationPriority.reminder => '✎',
        NotificationPriority.parent => '✉',
        NotificationPriority.info => 'i',
      };

  void _handleTap(BuildContext context, AppNotification n) {
    switch (n.category) {
      case 'underperformer':
        final admMatch = RegExp(r'ADM10(\d+)').firstMatch(n.subtitle);
        if (admMatch != null) {
          final sId = int.parse(admMatch.group(1)!).toString();
          context.push('/students/$sId');
        } else {
          final fallbackMatch = RegExp(r'\d+').firstMatch(n.subtitle);
          final sId = fallbackMatch != null ? fallbackMatch.group(0) : '3';
          context.push('/students/$sId');
        }
        break;
      case 'attendance_overdue':
        context.push('/attendance/c3');
        break;
      case 'marks_due':
        context.push('/marks');
        break;
      default:
        break;
    }
  }

  Future<void> _handleRefresh() async {
    try {
      await NotificationRefreshCoordinator.refresh(ref, isParent: false);
    } catch (_) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Unable to refresh. Showing last synced notifications.'),
          backgroundColor: AppColors.muted,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final notificationsAsync = ref.watch(notificationsProvider);

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'Notifications',
          style: TextStyle(fontWeight: FontWeight.w700),
        ),
        actions: [
          IconButton(
            icon: const Icon(Icons.done_all),
            tooltip: 'Mark all read',
            onPressed: () async {
              try {
                await ref.read(notificationsProvider.notifier).markAllAsRead();
              } catch (_) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Failed to update read status. Storing changes locally.'),
                    backgroundColor: AppColors.red,
                  ),
                );
              }
            },
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(14, 10, 14, 4),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  _FilterChip(
                      label: 'All',
                      active: _filter == null,
                      color: AppColors.blue,
                      onTap: () => setState(() => _filter = null)),
                  const SizedBox(width: 6),
                  ...NotificationPriority.values.map((p) => Padding(
                        padding: const EdgeInsets.only(right: 6),
                        child: _FilterChip(
                            label: _priorityLabel(p),
                            active: _filter == p,
                            color: _priorityColor(p),
                            onTap: () => setState(
                                () => _filter = _filter == p ? null : p)),
                      )),
                ],
              ),
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _handleRefresh,
              color: AppColors.blue,
              child: notificationsAsync.when(
                loading: () => _buildShimmerLoading(),
                error: (err, _) => SingleChildScrollView(
                  physics: const AlwaysScrollableScrollPhysics(),
                  child: Container(
                    height: MediaQuery.of(context).size.height - 250,
                    alignment: Alignment.center,
                    padding: const EdgeInsets.all(24.0),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.error_outline, size: 48, color: AppColors.red),
                        const SizedBox(height: 16),
                        const Text(
                          'Failed to load notifications',
                          style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: AppColors.ink),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          err.toString().replaceAll('Exception: ', ''),
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 12, color: AppColors.muted),
                        ),
                      ],
                    ),
                  ),
                ),
                data: (all) {
                  final items = _filter == null
                      ? all
                      : all.where((n) => n.priorityEnum == _filter).toList();

                  if (items.isEmpty) {
                    return SingleChildScrollView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      child: Container(
                        height: MediaQuery.of(context).size.height - 250,
                        alignment: Alignment.center,
                        padding: const EdgeInsets.all(24.0),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(
                              Icons.notifications_off_outlined,
                              size: 48,
                              color: AppColors.muted,
                            ),
                            const SizedBox(height: 16),
                            Text(
                              _filter == null ? 'No notifications' : 'No $_filter notifications',
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.bold,
                                color: AppColors.ink,
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }

                  return ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(14),
                    itemCount: items.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 8),
                    itemBuilder: (context, i) {
                      final n = items[i];
                      final col = _priorityColor(n.priorityEnum);
                      return GestureDetector(
                        onTap: () async {
                          try {
                            await ref.read(notificationsProvider.notifier).markAsRead(n);
                          } catch (_) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text('Failed to update read status. Storing changes locally.'),
                                backgroundColor: AppColors.red,
                              ),
                            );
                          }

                          if (n.type == 'notice') {
                            if (context.mounted) {
                              NoticeDetailDialog.show(context, n);
                            }
                          } else {
                            if (context.mounted) {
                              _handleTap(context, n);
                            }
                          }
                        },
                        child: Container(
                          decoration: BoxDecoration(
                            color: n.isRead ? Colors.white : const Color(0xFFEFF6FF),
                            border: Border.all(color: AppColors.lineFaint),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: IntrinsicHeight(
                            child: Row(
                              children: [
                                Container(
                                    width: 4,
                                    decoration: BoxDecoration(
                                        color: col,
                                        borderRadius: const BorderRadius.horizontal(
                                            left: Radius.circular(10)))),
                                Expanded(
                                  child: Padding(
                                    padding: const EdgeInsets.all(12),
                                    child: Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Container(
                                          width: 28,
                                          height: 28,
                                          decoration: BoxDecoration(
                                              color: col.withOpacity(0.12),
                                              shape: BoxShape.circle),
                                          alignment: Alignment.center,
                                          child: Text(_priorityIcon(n.priorityEnum),
                                              style: TextStyle(
                                                  color: col,
                                                  fontWeight: FontWeight.w800,
                                                  fontSize: 12)),
                                        ),
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Row(
                                                children: [
                                                  Text(_priorityLabel(n.priorityEnum),
                                                      style: TextStyle(
                                                          fontSize: 9,
                                                          fontWeight:
                                                              FontWeight.w700,
                                                          color: col,
                                                          letterSpacing: 0.5)),
                                                  const SizedBox(width: 4),
                                                  Text('· ${n.timeAgo}',
                                                      style: const TextStyle(
                                                          fontSize: 9,
                                                          color: AppColors.muted)),
                                                ],
                                              ),
                                              const SizedBox(height: 2),
                                              Text(n.title,
                                                  style: TextStyle(
                                                      fontSize: 12,
                                                      fontWeight: n.isRead ? FontWeight.bold : FontWeight.w900)),
                                              const SizedBox(height: 2),
                                              Text(n.subtitle,
                                                  style: const TextStyle(
                                                      fontSize: 10,
                                                      color: AppColors.muted)),
                                            ],
                                          ),
                                        ),
                                        if (!n.isRead)
                                          Container(
                                              width: 7,
                                              height: 7,
                                              margin: const EdgeInsets.only(top: 4),
                                              decoration: BoxDecoration(
                                                  color: col,
                                                  shape: BoxShape.circle)),
                                      ],
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildShimmerLoading() {
    return ListView.separated(
      padding: const EdgeInsets.all(14),
      itemCount: 5,
      separatorBuilder: (_, __) => const SizedBox(height: 8),
      itemBuilder: (context, index) {
        return Container(
          height: 60,
          decoration: BoxDecoration(
            color: Colors.white,
            border: Border.all(color: AppColors.lineFaint),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                Container(
                  width: 28,
                  height: 28,
                  decoration: const BoxDecoration(
                    color: AppColors.lineFaint,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Container(
                        width: 100,
                        height: 10,
                        color: AppColors.lineFaint,
                      ),
                      const SizedBox(height: 4),
                      Container(
                        width: double.infinity,
                        height: 8,
                        color: AppColors.lineFaint,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _FilterChip extends StatelessWidget {
  const _FilterChip(
      {required this.label,
      required this.active,
      required this.color,
      required this.onTap});
  final String label;
  final bool active;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: active ? color : Colors.white,
          border: Border.all(color: active ? color : AppColors.lineSoft),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Text(label,
            style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: active ? Colors.white : AppColors.muted)),
      ),
    );
  }
}
