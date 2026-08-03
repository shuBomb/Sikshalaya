import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/config/theme.dart';
import '../providers/parent_providers.dart';
import '../widgets/parent_notification_tile.dart';
import '../../data/models/parent_notification_model.dart';
import 'package:sikshalaya/features/notifications/data/models/notification_refresh_coordinator.dart';
import 'package:sikshalaya/features/notifications/presentation/widgets/notice_detail_dialog.dart';

class ParentNotificationsScreen extends ConsumerStatefulWidget {
  const ParentNotificationsScreen({super.key});

  @override
  ConsumerState<ParentNotificationsScreen> createState() =>
      _ParentNotificationsScreenState();
}

class _ParentNotificationsScreenState
    extends ConsumerState<ParentNotificationsScreen> {
  Future<void> _handleRefresh() async {
    try {
      await NotificationRefreshCoordinator.refresh(ref, isParent: true);
    } catch (_) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content:
              Text('Unable to refresh. Showing last synced notifications.'),
          backgroundColor: AppColors.muted,
        ),
      );
    }
  }

  void _handleNotificationTap(
      BuildContext context, ParentNotificationModel notif) async {
    try {
      await ref.read(parentNotificationsProvider.notifier).markAsRead(notif);
    } catch (_) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content:
              Text('Failed to update read status. Storing changes locally.'),
          backgroundColor: AppColors.red,
        ),
      );
    }

    if (notif.type == 'notice') {
      NoticeDetailDialog.show(context, notif);
      return;
    }

    final actionUrl = notif.actionUrl;
    if (actionUrl == null || actionUrl.isEmpty) return;

    final uri = Uri.parse(actionUrl);
    final segments = uri.pathSegments;
    int? childId;

    if (segments.length >= 3 &&
        segments[0] == 'parent' &&
        segments[1] == 'child') {
      childId = int.tryParse(segments[2]);
    } else if (segments.length >= 3 &&
        segments[0] == 'api' &&
        segments[1] == 'parent' &&
        segments[2] == 'child') {
      if (segments.length >= 4) {
        childId = int.tryParse(segments[3]);
      }
    }

    if (childId != null) {
      final hasAccess = ref.read(parentChildAccessValidatorProvider)(childId);
      if (!hasAccess) {
        GoRouter.of(context).go('/parent/home');
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Child record unavailable.'),
            backgroundColor: AppColors.red,
          ),
        );
        return;
      }
    }

    if (segments.length >= 4 &&
        segments[0] == 'parent' &&
        segments[1] == 'child') {
      final childIdStr = segments[2];
      final subView = segments[3];

      String tab = 'overview';
      if (subView == 'attendance')
        tab = 'attendance';
      else if (subView == 'behaviour' || subView == 'behavior')
        tab = 'behaviour';
      else if (subView == 'fees')
        tab = 'fees';
      else if (subView == 'performance' || subView == 'academics')
        tab = 'academics';

      GoRouter.of(context).go('/parent/child/$childIdStr?tab=$tab');
      return;
    }

    try {
      GoRouter.of(context).go(actionUrl);
    } catch (e) {
      GoRouter.of(context).go('/parent/home');
    }
  }

  @override
  Widget build(BuildContext context) {
    final filteredNotificationsAsync = ref.watch(filteredNotificationsProvider);
    final activeFilter = ref.watch(notificationFilterProvider);

    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        title: const Text(
          'Notifications',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
        ),
        backgroundColor: Colors.white,
        foregroundColor: AppColors.ink,
        elevation: 0,
        actions: [
          IconButton(
            icon: const Icon(Icons.done_all),
            tooltip: 'Mark all read',
            onPressed: () async {
              try {
                await ref
                    .read(parentNotificationsProvider.notifier)
                    .markAllAsRead();
              } catch (_) {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text(
                        'Failed to update read status. Storing changes locally.'),
                    backgroundColor: AppColors.red,
                  ),
                );
              }
            },
          ),
        ],
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Category filter chips
          Container(
            color: Colors.white,
            padding:
                const EdgeInsets.symmetric(horizontal: 16.0, vertical: 12.0),
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  'All',
                  'Attendance',
                  'Behaviour',
                  'Fees',
                  'Performance'
                ].map((filter) {
                  final isSelected = activeFilter == filter;
                  return Padding(
                    padding: const EdgeInsets.only(right: 8.0),
                    child: ChoiceChip(
                      label: Text(
                        filter,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: isSelected ? Colors.white : AppColors.muted,
                        ),
                      ),
                      selected: isSelected,
                      selectedColor: AppColors.blue,
                      backgroundColor: AppColors.bg,
                      onSelected: (val) {
                        if (val) {
                          ref.read(notificationFilterProvider.notifier).state =
                              filter;
                        }
                      },
                    ),
                  );
                }).toList(),
              ),
            ),
          ),
          const Divider(height: 1, color: AppColors.lineFaint),

          // Notification List
          Expanded(
            child: RefreshIndicator(
              onRefresh: _handleRefresh,
              color: AppColors.blue,
              child: filteredNotificationsAsync.when(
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
                        const Icon(Icons.error_outline,
                            size: 48, color: AppColors.red),
                        const SizedBox(height: 16),
                        const Text(
                          'Failed to load notifications',
                          style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.bold,
                              color: AppColors.ink),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          err.toString().replaceAll('Exception: ', ''),
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                              fontSize: 12, color: AppColors.muted),
                        ),
                      ],
                    ),
                  ),
                ),
                data: (list) {
                  if (list.isEmpty) {
                    return SingleChildScrollView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      child: Container(
                        height: MediaQuery.of(context).size.height - 250,
                        alignment: Alignment.center,
                        padding: const EdgeInsets.all(24.0),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Container(
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: AppColors.blue.withOpacity(0.08),
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(
                                Icons.notifications_off_outlined,
                                size: 48,
                                color: AppColors.blue,
                              ),
                            ),
                            const SizedBox(height: 20),
                            Text(
                              activeFilter == 'All'
                                  ? 'No notifications'
                                  : 'No $activeFilter updates',
                              style: const TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.bold,
                                color: AppColors.ink,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              activeFilter == 'All'
                                  ? 'We will notify you when there is an announcement or update.'
                                  : 'No notification updates found matching this filter category.',
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontSize: 12,
                                color: AppColors.muted,
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }

                  return ListView.builder(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(16),
                    itemCount: list.length,
                    itemBuilder: (context, index) {
                      final notif = list[index];
                      return ParentNotificationTile(
                        title: notif.title,
                        body: notif.body,
                        createdAt: notif.createdAt,
                        isRead: notif.read,
                        type: notif.category,
                        onTap: () => _handleNotificationTap(context, notif),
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
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: 5,
      itemBuilder: (context, index) {
        return Card(
          elevation: 0,
          margin: const EdgeInsets.only(bottom: 10),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: const BorderSide(color: AppColors.lineFaint),
          ),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Container(
                            width: 120,
                            height: 14,
                            decoration: BoxDecoration(
                              color: AppColors.lineFaint,
                              borderRadius: BorderRadius.circular(4),
                            ),
                          ),
                          Container(
                            width: 50,
                            height: 10,
                            decoration: BoxDecoration(
                              color: AppColors.lineFaint,
                              borderRadius: BorderRadius.circular(4),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Container(
                        width: double.infinity,
                        height: 12,
                        decoration: BoxDecoration(
                          color: AppColors.lineFaint,
                          borderRadius: BorderRadius.circular(4),
                        ),
                      ),
                      const SizedBox(height: 4),
                      Container(
                        width: 200,
                        height: 12,
                        decoration: BoxDecoration(
                          color: AppColors.lineFaint,
                          borderRadius: BorderRadius.circular(4),
                        ),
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
