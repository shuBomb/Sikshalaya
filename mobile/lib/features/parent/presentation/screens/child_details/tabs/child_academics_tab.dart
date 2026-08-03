import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sikshalaya/core/config/theme.dart';
import 'package:sikshalaya/features/parent/presentation/providers/parent_providers.dart';

class ChildAcademicsTab extends ConsumerWidget {
  final int childId;
  const ChildAcademicsTab({super.key, required this.childId});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final assessmentsAsync = ref.watch(childAssessmentsProvider(childId));

    return RefreshIndicator(
      onRefresh: () => ref.refresh(childAssessmentsProvider(childId).future),
      color: AppColors.blue,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16.0),
        child: assessmentsAsync.when(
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
                'Error loading academics: $err',
                style: const TextStyle(color: AppColors.red, fontSize: 13),
              ),
            ),
          ),
          data: (assessments) {
            if (assessments.isEmpty) {
              return Card(
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                  side: const BorderSide(color: AppColors.lineFaint),
                ),
                child: Padding(
                  padding: const EdgeInsets.all(32.0),
                  child: Column(
                    children: [
                      const Icon(Icons.assignment_turned_in_outlined,
                          size: 44, color: AppColors.muted),
                      const SizedBox(height: 10),
                      Text(
                        'No assessment records found.',
                        style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.muted,
                            fontWeight: FontWeight.bold),
                      ),
                    ],
                  ),
                ),
              );
            }

            final childrenWidgets = <Widget>[
              Text(
                'Academic Assessment Log',
                style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.bold,
                    color: AppColors.ink),
              ),
              const SizedBox(height: 10),
            ];

            for (final a in assessments) {
              final percent = a.percentage ?? 0.0;
              final isAbsent = a.isAbsent;
              final conducted = a.conductedOn;

              childrenWidgets.add(
                Card(
                  elevation: 0,
                  margin: const EdgeInsets.only(bottom: 12),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                    side: const BorderSide(color: AppColors.lineFaint),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        // Top section: Assessment Title, Type and Status Badge
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    a.title,
                                    style: const TextStyle(
                                      fontSize: 14,
                                      fontWeight: FontWeight.bold,
                                      color: AppColors.ink,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${a.type.toUpperCase()} • Conducted on ${conducted.day} ${_getMonthName(conducted.month)} ${conducted.year}',
                                    style: const TextStyle(
                                      fontSize: 10,
                                      color: AppColors.muted,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: isAbsent
                                    ? AppColors.red.withOpacity(0.08)
                                    : (a.passed
                                        ? AppColors.green.withOpacity(0.08)
                                        : AppColors.red.withOpacity(0.08)),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Text(
                                isAbsent
                                    ? 'Absent'
                                    : (a.passed ? 'Passed' : 'Failed'),
                                style: TextStyle(
                                  fontSize: 9,
                                  color: isAbsent
                                      ? AppColors.red
                                      : (a.passed
                                          ? AppColors.green
                                          : AppColors.red),
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),

                        // Mid Section: Score display
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  isAbsent
                                      ? '--'
                                      : '${a.marksObtained} / ${a.maxMarks.toInt()}',
                                  style: const TextStyle(
                                    fontSize: 18,
                                    fontWeight: FontWeight.bold,
                                    color: AppColors.ink,
                                  ),
                                ),
                                Text(
                                  'Obtained Marks',
                                  style: const TextStyle(
                                      fontSize: 10,
                                      color: AppColors.muted,
                                      fontWeight: FontWeight.w500),
                                ),
                              ],
                            ),
                            if (!isAbsent)
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  Text(
                                    '${percent.toStringAsFixed(1)}%',
                                    style: TextStyle(
                                      fontSize: 18,
                                      fontWeight: FontWeight.bold,
                                      color: percent >= 75
                                          ? AppColors.green
                                          : (percent >= 40
                                              ? AppColors.blue
                                              : AppColors.red),
                                    ),
                                  ),
                                  Text(
                                    'Percentage',
                                    style: const TextStyle(
                                        fontSize: 10,
                                        color: AppColors.muted,
                                        fontWeight: FontWeight.w500),
                                  ),
                                ],
                              ),
                          ],
                        ),
                        const SizedBox(height: 12),

                        // Marks progress bar
                        if (!isAbsent)
                          ClipRRect(
                            borderRadius: BorderRadius.circular(4),
                            child: LinearProgressIndicator(
                              value: percent / 100,
                              backgroundColor: AppColors.lineFaint,
                              color: percent >= 75
                                  ? AppColors.green
                                  : (percent >= 40
                                      ? AppColors.blue
                                      : AppColors.red),
                              minHeight: 6,
                            ),
                          ),
                        if (!isAbsent) const SizedBox(height: 12),

                        // Notes/Comments section
                        if (a.note != null && a.note!.isNotEmpty)
                          Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: AppColors.bg,
                              borderRadius: BorderRadius.circular(6),
                              border: Border.all(
                                  color: AppColors.lineFaint, width: 0.5),
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Icon(Icons.comment_outlined,
                                    size: 14, color: AppColors.muted),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    'Teacher note: "${a.note}"',
                                    style: const TextStyle(
                                      fontSize: 11,
                                      fontStyle: FontStyle.italic,
                                      color: AppColors.muted,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              );
            }

            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: childrenWidgets,
            );
          },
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
