import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sikshalaya/core/config/theme.dart';
import 'package:sikshalaya/features/parent/presentation/providers/parent_providers.dart';

class ChildOverviewTab extends ConsumerWidget {
  final int childId;
  final void Function(int) onSwitchTab;

  const ChildOverviewTab({
    super.key,
    required this.childId,
    required this.onSwitchTab,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final dashboardAsync = ref.watch(childDashboardProvider(childId));
    final attendanceAsync = ref.watch(childAttendanceProvider(childId));

    return RefreshIndicator(
      onRefresh: () async {
        await Future.wait([
          ref.refresh(childDashboardProvider(childId).future),
          ref.refresh(childAttendanceProvider(childId).future),
        ]);
      },
      color: AppColors.blue,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16.0),
        child: dashboardAsync.when(
          loading: () => const Center(
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: 40.0),
              child: CircularProgressIndicator(color: AppColors.blue),
            ),
          ),
          error: (err, _) => Center(
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 40.0),
              child: Text(
                'Error loading dashboard: $err',
                style: const TextStyle(color: AppColors.red, fontSize: 13),
              ),
            ),
          ),
          data: (dashboard) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Underperformer Alert Badge (If applicable)
                if (dashboard.isUnderperformer) ...[
                  Card(
                    color: AppColors.red.withOpacity(0.06),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                      side: const BorderSide(color: AppColors.red, width: 0.5),
                    ),
                    elevation: 0,
                    margin: const EdgeInsets.only(bottom: 16),
                    child: Padding(
                      padding: const EdgeInsets.all(12.0),
                      child: Row(
                        children: [
                          const Icon(Icons.warning_amber_rounded,
                              color: AppColors.red, size: 22),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Performance Alert',
                                  style: TextStyle(
                                    fontWeight: FontWeight.bold,
                                    fontSize: 12,
                                    color: AppColors.red,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  'Attention required in: ${dashboard.underperformerDims.join(", ")}',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: AppColors.ink,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],

                // Grid of Main Tab Indicators
                Row(
                  children: [
                    Expanded(
                      child: _buildMetricCard(
                        label: 'Academics',
                        value: dashboard.academicsPct != null
                            ? '${dashboard.academicsPct!.toStringAsFixed(1)}%'
                            : '--',
                        icon: Icons.school_outlined,
                        color: AppColors.blue,
                        onTap: () => onSwitchTab(2), // Switch to Academics
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _buildMetricCard(
                        label: 'Attendance',
                        value: attendanceAsync.when(
                          data: (a) => '${a.percentage.toStringAsFixed(1)}%',
                          error: (err, stack) {
                            print('DEBUG: attendanceAsync error: $err\n$stack');
                            return dashboard.punctualityPct != null
                                ? '${dashboard.punctualityPct!.toStringAsFixed(1)}%'
                                : '--';
                          },
                          loading: () => '...',
                        ),
                        icon: Icons.calendar_today_outlined,
                        color: AppColors.green,
                        onTap: () => onSwitchTab(1), // Switch to Attendance
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _buildMetricCard(
                        label: 'Behaviour',
                        value: dashboard.behaviourScore != null
                            ? '${dashboard.behaviourScore!.toStringAsFixed(0)}'
                            : '--',
                        icon: Icons.trending_up_outlined,
                        color: AppColors.yellow,
                        onTap: () => onSwitchTab(3), // Switch to Behaviour
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 24),

                // Recent Notices Section
                const Text(
                  'Recent School Notices',
                  style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                      color: AppColors.ink),
                ),
                const SizedBox(height: 10),
                if (dashboard.recentNotices.isEmpty)
                  _buildEmptyState('No recent notices for this school')
                else
                  ...dashboard.recentNotices.map((n) => Card(
                        elevation: 0,
                        margin: const EdgeInsets.only(bottom: 10),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                          side: const BorderSide(color: AppColors.lineFaint),
                        ),
                        child: Padding(
                          padding: const EdgeInsets.all(12.0),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment:
                                    MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Text(
                                      n.title,
                                      style: const TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.bold,
                                        color: AppColors.ink,
                                      ),
                                    ),
                                  ),
                                  if (n.priority.toLowerCase() == 'high')
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                          horizontal: 6, vertical: 1),
                                      decoration: BoxDecoration(
                                        color: AppColors.red.withOpacity(0.1),
                                        borderRadius: BorderRadius.circular(4),
                                      ),
                                      child: const Text(
                                        'HIGH',
                                        style: TextStyle(
                                          fontSize: 9,
                                          color: AppColors.red,
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                    ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              Text(
                                n.body,
                                style: const TextStyle(
                                    fontSize: 12, color: AppColors.muted),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                '${n.createdAt.day} ${_getMonthName(n.createdAt.month)} ${n.createdAt.year}',
                                style: const TextStyle(
                                    fontSize: 10,
                                    color: AppColors.muted,
                                    fontWeight: FontWeight.w500),
                              ),
                            ],
                          ),
                        ),
                      )),
                const SizedBox(height: 20),

                // Recent Assessments Section
                const Text(
                  'Recent Assessments',
                  style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                      color: AppColors.ink),
                ),
                const SizedBox(height: 10),
                if (dashboard.recentAssessments.isEmpty)
                  _buildEmptyState('No recent marks published yet')
                else
                  ...dashboard.recentAssessments.map((a) => Card(
                        elevation: 0,
                        margin: const EdgeInsets.only(bottom: 10),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                          side: const BorderSide(color: AppColors.lineFaint),
                        ),
                        child: ListTile(
                          contentPadding: const EdgeInsets.symmetric(
                              horizontal: 12, vertical: 4),
                          leading: CircleAvatar(
                            backgroundColor: AppColors.blue.withOpacity(0.08),
                            child: const Icon(Icons.assignment_outlined,
                                color: AppColors.blue, size: 20),
                          ),
                          title: Text(
                            a.title,
                            style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.bold,
                                color: AppColors.ink),
                          ),
                          subtitle: Text(
                            'Conducted on ${a.conductedOn.day} ${_getMonthName(a.conductedOn.month)}',
                            style: const TextStyle(
                                fontSize: 11, color: AppColors.muted),
                          ),
                          trailing: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Text(
                                a.marksObtained is num
                                    ? '${a.marksObtained} / ${a.maxMarks.toInt()}'
                                    : '${a.marksObtained}',
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.ink,
                                ),
                              ),
                              const Text(
                                'Obtained',
                                style: TextStyle(
                                    fontSize: 9, color: AppColors.muted),
                              )
                            ],
                          ),
                        ),
                      )),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _buildMetricCard({
    required String label,
    required String value,
    required IconData icon,
    required Color color,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(10),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: AppColors.lineFaint),
        ),
        child: Column(
          children: [
            CircleAvatar(
              radius: 18,
              backgroundColor: color.withOpacity(0.08),
              child: Icon(icon, color: color, size: 18),
            ),
            const SizedBox(height: 8),
            Text(
              value,
              style: const TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: AppColors.ink),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: const TextStyle(
                  fontSize: 10,
                  fontWeight: FontWeight.w600,
                  color: AppColors.muted),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyState(String text) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(10),
        side: const BorderSide(color: AppColors.lineFaint),
      ),
      child: Padding(
        padding: const EdgeInsets.all(20.0),
        child: Center(
          child: Text(
            text,
            style: const TextStyle(
                fontSize: 12,
                color: AppColors.muted,
                fontWeight: FontWeight.w500),
          ),
        ),
      ),
    );
  }

  String _getMonthName(int month) {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec'
    ];
    if (month >= 1 && month <= 12) return months[month - 1];
    return '';
  }
}
