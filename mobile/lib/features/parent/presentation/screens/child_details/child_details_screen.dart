import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sikshalaya/core/config/theme.dart';
import 'package:sikshalaya/features/parent/presentation/providers/parent_providers.dart';
import 'tabs/child_academics_tab.dart';
import 'tabs/child_attendance_tab.dart';
import 'tabs/child_behaviour_tab.dart';
import 'tabs/child_overview_tab.dart';

class ChildDetailsScreen extends ConsumerStatefulWidget {
  final int childId;
  final int initialTab;
  const ChildDetailsScreen(
      {super.key, required this.childId, this.initialTab = 0});

  @override
  ConsumerState<ChildDetailsScreen> createState() => _ChildDetailsScreenState();
}

class _ChildDetailsScreenState extends ConsumerState<ChildDetailsScreen>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;

  @override
  void initState() {
    super.initState();
    final index =
        widget.initialTab >= 0 && widget.initialTab < 4 ? widget.initialTab : 0;
    _tabController = TabController(length: 4, vsync: this, initialIndex: index);
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  void _switchTab(int index) {
    if (index >= 0 && index < 4) {
      _tabController.animateTo(index);
    }
  }

  Future<void> _handleRefresh() async {
    try {
      await Future.wait([
        ref.refresh(childProfileProvider(widget.childId).future),
        ref.refresh(childDashboardProvider(widget.childId).future),
        ref.refresh(childAttendanceProvider(widget.childId).future),
        ref.refresh(childFeesProvider(widget.childId).future),
        ref.refresh(childAssessmentsProvider(widget.childId).future),
        ref.refresh(childBehaviourProvider(widget.childId).future),
      ]);
    } catch (_) {
      // Refresh failure handled by individual tabs
    }
  }

  @override
  Widget build(BuildContext context) {
    final profileAsync = ref.watch(childProfileProvider(widget.childId));

    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        title: profileAsync.when(
          data: (p) => Text(
            p.name,
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
          ),
          error: (_, __) => const Text('Child Details'),
          loading: () => const Text('Loading...'),
        ),
        backgroundColor: Colors.white,
        foregroundColor: AppColors.ink,
        elevation: 0,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: _handleRefresh,
          ),
        ],
      ),
      body: profileAsync.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppColors.blue),
        ),
        error: (err, _) => Center(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.error_outline, size: 48, color: AppColors.red),
                const SizedBox(height: 16),
                Text(
                  'Failed to load child details: ${err.toString().replaceAll('Exception: ', '')}',
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: AppColors.muted, fontSize: 13),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  onPressed: _handleRefresh,
                  child: const Text('Retry'),
                ),
              ],
            ),
          ),
        ),
        data: (profile) {
          final initials = profile.name
              .trim()
              .split(' ')
              .where((w) => w.isNotEmpty)
              .map((w) => w[0])
              .take(2)
              .join()
              .toUpperCase();

          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Child Profile Card Header
              Container(
                color: Colors.white,
                padding: const EdgeInsets.symmetric(
                    horizontal: 16.0, vertical: 12.0),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 26,
                      backgroundColor: AppColors.blue.withOpacity(0.08),
                      backgroundImage: profile.photo != null
                          ? NetworkImage(profile.photo!)
                          : null,
                      child: profile.photo == null
                          ? Text(
                              initials.isEmpty ? 'C' : initials,
                              style: const TextStyle(
                                color: AppColors.blue,
                                fontWeight: FontWeight.bold,
                                fontSize: 15,
                              ),
                            )
                          : null,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  profile.name,
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.bold,
                                    color: AppColors.ink,
                                  ),
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 8, vertical: 2),
                                decoration: BoxDecoration(
                                  color: AppColors.blue.withOpacity(0.08),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Text(
                                  profile.relation,
                                  style: const TextStyle(
                                    fontSize: 10,
                                    color: AppColors.blue,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 3),
                          Text(
                            'Class ${profile.className} • Roll No ${profile.rollNo ?? "--"}',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: AppColors.muted,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Class Teacher: ${profile.classTeacherName ?? "--"}',
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: AppColors.blue,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            profile.schoolName,
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w500,
                              color: AppColors.muted,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1, color: AppColors.lineFaint),

              // TabBar Navigation
              Container(
                color: Colors.white,
                child: TabBar(
                  controller: _tabController,
                  isScrollable: true,
                  labelColor: AppColors.blue,
                  unselectedLabelColor: AppColors.muted,
                  indicatorColor: AppColors.blue,
                  labelStyle: const TextStyle(
                      fontWeight: FontWeight.bold, fontSize: 12),
                  unselectedLabelStyle: const TextStyle(
                      fontWeight: FontWeight.w600, fontSize: 12),
                  tabs: const [
                    Tab(text: 'Overview'),
                    Tab(text: 'Attendance'),
                    Tab(text: 'Academics'),
                    Tab(text: 'Behaviour'),
                  ],
                ),
              ),
              const Divider(height: 1, color: AppColors.lineFaint),

              // Scrollable Tab Views
              Expanded(
                child: TabBarView(
                  controller: _tabController,
                  children: [
                    ChildOverviewTab(
                        childId: widget.childId, onSwitchTab: _switchTab),
                    ChildAttendanceTab(childId: widget.childId),
                    ChildAcademicsTab(childId: widget.childId),
                    ChildBehaviourTab(childId: widget.childId),
                  ],
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
