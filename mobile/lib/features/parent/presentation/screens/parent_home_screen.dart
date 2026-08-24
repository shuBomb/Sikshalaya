import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:cached_network_image/cached_network_image.dart';
import '../../../../core/config/theme.dart';
import '../../../auth/presentation/providers/parent_providers.dart';
import '../providers/parent_providers.dart';
import '../widgets/parent_child_card.dart';
import '../widgets/parent_notification_tile.dart';
import '../widgets/parent_stat_card.dart';
import '../widgets/finance_summary_card.dart';

class ParentHomeScreen extends ConsumerStatefulWidget {
  const ParentHomeScreen({super.key});

  @override
  ConsumerState<ParentHomeScreen> createState() => _ParentHomeScreenState();
}

class _ParentHomeScreenState extends ConsumerState<ParentHomeScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadData();
    });
  }

  Future<void> _loadData() async {
    // Initial fetch of background data
    try {
      await Future.wait([
        ref.read(refreshSessionProvider.future),
        ref.read(parentNotificationsProvider.future),
        ref.read(parentUnreadNotificationsCountProvider.future),
        ref.read(parentDashboardOverviewProvider.future),
      ]);
    } catch (_) {
      // Failures are gracefully ignored in background load
    }
  }

  Future<void> _handleRefresh() async {
    try {
      await Future.wait([
        ref.refresh(refreshSessionProvider.future),
        ref.refresh(parentNotificationsProvider.future),
        ref.refresh(parentUnreadNotificationsCountProvider.future),
        ref.refresh(parentDashboardOverviewProvider.future),
      ]);
    } catch (err) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Refresh failed: ${err.toString().replaceAll('Exception: ', '')}'),
            backgroundColor: AppColors.red,
          ),
        );
      }
    }
  }

  String _getGreeting() {
    final hour = DateTime.now().hour;
    if (hour < 12) {
      return 'Good Morning';
    } else if (hour < 17) {
      return 'Good Afternoon';
    } else {
      return 'Good Evening';
    }
  }

  void _onChildTap(int childId) {
    context.push('/parent/child/$childId');
  }

  @override
  Widget build(BuildContext context) {
    // Automatically route back to login if session is invalidated
    ref.listen<ParentSessionState>(parentAuthSessionProvider, (previous, next) {
      if (!next.isAuthenticated) {
        context.go('/login');
      }
    });

    final sessionState = ref.watch(parentAuthSessionProvider);
    final parent = sessionState.parentUser;
    final children = sessionState.children;

    final profileAsync = ref.watch(parentProfileProvider);
    final parentProfile = profileAsync.value;
    final avatarUrl = parentProfile?.avatarUrl ?? parent?.avatarUrl;

    final unreadCountAsync = ref.watch(parentUnreadNotificationsCountProvider);
    final notificationsAsync = ref.watch(parentNotificationsProvider);
    final overviewAsync = ref.watch(parentDashboardOverviewProvider);

    final unreadCount = unreadCountAsync.value ?? 0;

    // Generate initials fallback
    final parentName = parentProfile?.name ?? parent?.name ?? 'Parent';
    final initials = parentName
        .trim()
        .split(' ')
        .where((w) => w.isNotEmpty)
        .map((w) => w[0])
        .take(2)
        .join()
        .toUpperCase();

    return Scaffold(
      backgroundColor: AppColors.bg,
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () async {
            await Future.wait([
              _handleRefresh(),
              ref.refresh(parentProfileProvider.future),
            ]);
          },
          color: AppColors.blue,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Greeting Header
                Row(
                  children: [
                    CachedNetworkImage(
                      imageUrl: avatarUrl ?? '',
                      imageBuilder: (context, imageProvider) => CircleAvatar(
                        radius: 24,
                        backgroundImage: imageProvider,
                      ),
                      placeholder: (context, url) => CircleAvatar(
                        radius: 24,
                        backgroundColor: AppColors.blue.withOpacity(0.1),
                        child: Text(
                          initials.isEmpty ? 'P' : initials,
                          style: const TextStyle(
                            color: AppColors.blue,
                            fontWeight: FontWeight.bold,
                            fontSize: 14,
                          ),
                        ),
                      ),
                      errorWidget: (context, url, error) => CircleAvatar(
                        radius: 24,
                        backgroundColor: AppColors.blue.withOpacity(0.1),
                        child: Text(
                          initials.isEmpty ? 'P' : initials,
                          style: const TextStyle(
                            color: AppColors.blue,
                            fontWeight: FontWeight.bold,
                            fontSize: 14,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _getGreeting(),
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: AppColors.muted,
                            ),
                          ),
                          Text(
                            parentName,
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                              color: AppColors.ink,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),

                // Quick Stats Grid
                GridView.count(
                  crossAxisCount: 2,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                  childAspectRatio: 2.2,
                  children: [
                    ParentStatCard(
                      label: 'Attendance',
                      value: overviewAsync.when(
                        data: (m) => m['attendance'] != null
                            ? '${m['attendance']!.toStringAsFixed(1)}%'
                            : '--',
                        error: (_, __) => '--',
                        loading: () => '...',
                      ),
                      icon: Icons.calendar_today_outlined,
                      iconColor: AppColors.green,
                      iconBackgroundColor: AppColors.green.withOpacity(0.08),
                    ),
                    ParentStatCard(
                      label: 'Academic Performance',
                      value: overviewAsync.when(
                        data: (m) => m['performance'] != null
                            ? '${m['performance']!.toStringAsFixed(1)}%'
                            : '--',
                        error: (_, __) => '--',
                        loading: () => '...',
                      ),
                      icon: Icons.trending_up_outlined,
                      iconColor: AppColors.yellow,
                      iconBackgroundColor: AppColors.yellow.withOpacity(0.08),
                    ),
                    ParentStatCard(
                      label: 'Behaviour Score',
                      value: overviewAsync.when(
                        data: (m) => m['behaviour'] != null
                            ? '${m['behaviour']!.toStringAsFixed(0)} pts'
                            : '--',
                        error: (_, __) => '--',
                        loading: () => '...',
                      ),
                      icon: Icons.emoji_emotions_outlined,
                      iconColor: AppColors.blue,
                      iconBackgroundColor: AppColors.blue.withOpacity(0.08),
                    ),
                  ],
                ),
                const SizedBox(height: 24),
                
                // Compact Finance Summary Card
                overviewAsync.when(
                  data: (m) {
                    final totalPending = m['totalPendingAmount'] as double? ?? 0.0;
                    if (totalPending > 0) {
                      return FinanceSummaryCard(
                        totalOutstanding: totalPending,
                        nextDueDate: m['nextFeeDueDate'] as String? ?? '--',
                        childCount: children.length,
                      );
                    }
                    return const SizedBox.shrink();
                  },
                  error: (_, __) => const SizedBox.shrink(),
                  loading: () => const SizedBox.shrink(),
                ),

                // My Children Section
                const Text(
                  'My Children',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                    color: AppColors.ink,
                  ),
                ),
                const SizedBox(height: 10),
                if (children.isEmpty)
                  Card(
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                      side: const BorderSide(color: AppColors.lineFaint),
                    ),
                    child: const Padding(
                      padding: EdgeInsets.all(24.0),
                      child: Column(
                        children: [
                          Icon(Icons.child_care_outlined, size: 40, color: AppColors.muted),
                          SizedBox(height: 8),
                          Text(
                            'No children linked to this account yet',
                            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AppColors.muted),
                          ),
                        ],
                      ),
                    ),
                  )
                else
                  ...children.map((child) => ParentChildCard(
                        childId: child.id,
                        name: child.name,
                        className: child.className,
                        relation: child.relation,
                        schoolName: child.schoolName,
                        photo: child.photo,
                        onChildTap: _onChildTap,
                      )),
                const SizedBox(height: 24),

                // Recent Notifications / Activity Section
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Recent Activity',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.bold,
                        color: AppColors.ink,
                      ),
                    ),
                    TextButton(
                      onPressed: () => context.go('/parent/notifications'),
                      child: const Text(
                        'View All',
                        style: TextStyle(
                          fontSize: 12,
                           fontWeight: FontWeight.w700,
                          color: AppColors.blue,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),

                notificationsAsync.when(
                  loading: () => const Center(
                    child: Padding(
                      padding: EdgeInsets.symmetric(vertical: 24.0),
                      child: CircularProgressIndicator(),
                    ),
                  ),
                  error: (err, _) => Center(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 24.0),
                      child: Text(
                        'Error loading activity: $err',
                        style: const TextStyle(color: AppColors.red, fontSize: 12),
                      ),
                    ),
                  ),
                  data: (list) {
                    final filteredList = list.where((notif) {
                      final category = notif.category?.toLowerCase() ?? '';
                      return category == 'attendance' || category == 'behaviour' || category == 'fees';
                    }).take(5).toList();

                    if (filteredList.isEmpty) {
                      return Card(
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                          side: const BorderSide(color: AppColors.lineFaint),
                        ),
                        child: const Padding(
                          padding: EdgeInsets.all(24.0),
                          child: Column(
                            children: [
                              Icon(Icons.history_outlined, size: 36, color: AppColors.muted),
                              SizedBox(height: 8),
                              Text(
                                'No recent activity',
                                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AppColors.muted),
                              ),
                            ],
                          ),
                        ),
                      );
                    }
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: filteredList.map((notif) {
                        return ParentNotificationTile(
                          title: notif.title,
                          body: notif.body,
                          createdAt: notif.createdAt,
                          isRead: notif.read,
                          type: notif.category,
                          onTap: () => context.go('/parent/notifications'),
                        );
                      }).toList(),
                    );
                  },
                ),
                const SizedBox(height: 24),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
