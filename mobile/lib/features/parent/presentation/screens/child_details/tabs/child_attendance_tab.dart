import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sikshalaya/core/config/theme.dart';
import 'package:sikshalaya/features/parent/presentation/providers/parent_providers.dart';

class ChildAttendanceTab extends ConsumerWidget {
  final int childId;
  const ChildAttendanceTab({super.key, required this.childId});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final attendanceAsync = ref.watch(childAttendanceProvider(childId));

    return RefreshIndicator(
      onRefresh: () => ref.refresh(childAttendanceProvider(childId).future),
      color: AppColors.blue,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16.0),
        child: attendanceAsync.when(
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
                'Error loading attendance: $err',
                style: const TextStyle(color: AppColors.red, fontSize: 13),
              ),
            ),
          ),
          data: (attendance) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Attendance Summary Ring / Header Card
                Card(
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                    side: const BorderSide(color: AppColors.lineFaint),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      children: [
                        Text(
                          '${attendance.percentage.toStringAsFixed(1)}%',
                          style: TextStyle(
                            fontSize: 32,
                            fontWeight: FontWeight.bold,
                            color: attendance.percentage >= 75
                                ? AppColors.green
                                : AppColors.red,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Overall Attendance Rate',
                          style: TextStyle(
                              fontSize: 12,
                              color: AppColors.muted,
                              fontWeight: FontWeight.w600),
                        ),
                        const SizedBox(height: 16),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceAround,
                          children: [
                            _buildLegendItem(
                                'Present', attendance.present, AppColors.green),
                            _buildLegendItem(
                                'Absent', attendance.absent, AppColors.red),
                            _buildLegendItem(
                                'Late', attendance.late, AppColors.yellow),
                          ],
                        )
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 24),

                // Attendance Timeline/Logs
                const Text(
                  'Daily Attendance Logs',
                  style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                      color: AppColors.ink),
                ),
                const SizedBox(height: 10),
                if (attendance.history.isEmpty)
                  Card(
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                      side: const BorderSide(color: AppColors.lineFaint),
                    ),
                    child: const Padding(
                      padding: EdgeInsets.all(24.0),
                      child: Center(
                        child: Text(
                          'No attendance history logs found.',
                          style: TextStyle(
                              fontSize: 12,
                              color: AppColors.muted,
                              fontWeight: FontWeight.w500),
                        ),
                      ),
                    ),
                  )
                else
                  ...attendance.history.map((item) {
                    final date = DateTime.tryParse(item.date) ?? DateTime.now();
                    Color statusColor = AppColors.green;
                    String statusLabel = 'Present';
                    IconData statusIcon = Icons.check_circle_outline;

                    if (item.status.toLowerCase() == 'absent') {
                      statusColor = AppColors.red;
                      statusLabel = 'Absent';
                      statusIcon = Icons.cancel_outlined;
                    } else if (item.status.toLowerCase() == 'late') {
                      statusColor = AppColors.yellow;
                      statusLabel = 'Late';
                      statusIcon = Icons.access_time_outlined;
                    }

                    return Card(
                      elevation: 0,
                      margin: const EdgeInsets.only(bottom: 8),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                        side: const BorderSide(color: AppColors.lineFaint),
                      ),
                      child: ListTile(
                        contentPadding: const EdgeInsets.symmetric(
                            horizontal: 16, vertical: 4),
                        leading: CircleAvatar(
                          backgroundColor: statusColor.withOpacity(0.08),
                          child: Icon(statusIcon, color: statusColor, size: 20),
                        ),
                        title: Text(
                          '${date.day} ${_getMonthName(date.month)} ${date.year}',
                          style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.bold,
                              color: AppColors.ink),
                        ),
                        trailing: Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: statusColor.withOpacity(0.08),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            statusLabel,
                            style: TextStyle(
                              fontSize: 10,
                              color: statusColor,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ),
                    );
                  }),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _buildLegendItem(String label, int count, Color color) {
    return Column(
      children: [
        Text(
          '$count',
          style: const TextStyle(
              fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.ink),
        ),
        const SizedBox(height: 2),
        Row(
          children: [
            Container(
              width: 8,
              height: 8,
              decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: const TextStyle(
                  fontSize: 11,
                  color: AppColors.muted,
                  fontWeight: FontWeight.w600),
            )
          ],
        )
      ],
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
