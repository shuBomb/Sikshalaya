import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sikshalaya/core/config/theme.dart';
import 'package:sikshalaya/features/parent/presentation/providers/parent_providers.dart';

class ChildBehaviourTab extends ConsumerWidget {
  final int childId;
  const ChildBehaviourTab({super.key, required this.childId});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final behaviourAsync = ref.watch(childBehaviourProvider(childId));

    return RefreshIndicator(
      onRefresh: () => ref.refresh(childBehaviourProvider(childId).future),
      color: AppColors.blue,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16.0),
        child: behaviourAsync.when(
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
                'Error loading behaviour: $err',
                style: const TextStyle(color: AppColors.red, fontSize: 13),
              ),
            ),
          ),
          data: (behaviour) {
            final score = behaviour.behaviourScore;
            Color scoreColor = AppColors.green;
            String rating = 'Excellent';

            if (score < 60) {
              scoreColor = AppColors.red;
              rating = 'Needs Attention';
            } else if (score < 80) {
              scoreColor = AppColors.yellow;
              rating = 'Satisfactory';
            }

            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Score Gauge Card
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
                          '${score.toInt()}',
                          style: TextStyle(
                            fontSize: 36,
                            fontWeight: FontWeight.bold,
                            color: scoreColor,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          rating,
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.bold,
                            color: scoreColor,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Overall Behaviour Score',
                          style: TextStyle(
                              fontSize: 10,
                              color: AppColors.muted,
                              fontWeight: FontWeight.w600),
                        ),
                        const SizedBox(height: 16),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceAround,
                          children: [
                            _buildCountItem('Positive', behaviour.positiveCount,
                                AppColors.green),
                            _buildCountItem('Negative', behaviour.negativeCount,
                                AppColors.red),
                            _buildCountItem(
                                'Net Delta',
                                behaviour.totalWeightDelta.toInt(),
                                AppColors.blue),
                          ],
                        )
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 24),

                // Timeline Logs
                const Text(
                  'Behaviour Timeline Log',
                  style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                      color: AppColors.ink),
                ),
                const SizedBox(height: 10),
                if (behaviour.logs.isEmpty)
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
                          'No behaviour logs found.',
                          style: TextStyle(
                              fontSize: 12,
                              color: AppColors.muted,
                              fontWeight: FontWeight.w500),
                        ),
                      ),
                    ),
                  )
                else
                  ...behaviour.logs.map((log) {
                    final isPos = log.kind.toLowerCase() == 'positive';
                    final date = DateTime.tryParse(log.date) ?? DateTime.now();

                    return Card(
                      elevation: 0,
                      margin: const EdgeInsets.only(bottom: 10),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                        side: const BorderSide(color: AppColors.lineFaint),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(12.0),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Row(
                                    children: [
                                      Icon(
                                        isPos
                                            ? Icons.add_circle
                                            : Icons.remove_circle,
                                        color: isPos
                                            ? AppColors.green
                                            : AppColors.red,
                                        size: 18,
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: Text(
                                          log.preset,
                                          style: const TextStyle(
                                            fontSize: 13,
                                            fontWeight: FontWeight.bold,
                                            color: AppColors.ink,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 8, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: isPos
                                        ? AppColors.green.withOpacity(0.08)
                                        : AppColors.red.withOpacity(0.08),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    isPos
                                        ? '+${log.weight.toInt()}'
                                        : '-${log.weight.toInt()}',
                                    style: TextStyle(
                                      fontSize: 10,
                                      color: isPos
                                          ? AppColors.green
                                          : AppColors.red,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                )
                              ],
                            ),
                            if (log.note != null && log.note!.isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Text(
                                log.note!,
                                style: const TextStyle(
                                    fontSize: 12, color: AppColors.muted),
                              ),
                            ],
                            const SizedBox(height: 8),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  'Category: ${log.category.toUpperCase()}',
                                  style: const TextStyle(
                                    fontSize: 9,
                                    color: AppColors.muted,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                                Text(
                                  '${date.day} ${_getMonthName(date.month)} ${date.year}',
                                  style: const TextStyle(
                                    fontSize: 9,
                                    color: AppColors.muted,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ],
                            )
                          ],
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

  Widget _buildCountItem(String label, int val, Color color) {
    return Column(
      children: [
        Text(
          val > 0 && label == 'Net Delta' ? '+$val' : '$val',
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
