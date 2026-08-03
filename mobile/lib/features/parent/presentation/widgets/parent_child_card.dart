import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:cached_network_image/cached_network_image.dart';
import '../../../../core/config/theme.dart';
import '../providers/parent_providers.dart';

class ParentChildCard extends ConsumerWidget {
  final int childId;
  final String name;
  final String? className;
  final String? relation;
  final String? schoolName;
  final String? photo;
  final ValueChanged<int> onChildTap;

  const ParentChildCard({
    required this.childId,
    required this.name,
    required this.onChildTap,
    this.className,
    this.relation,
    this.schoolName,
    this.photo,
    super.key,
  });

  String _getBehaviourLabel(double? score) {
    if (score == null) return '--';
    if (score >= 90) return '${score.toStringAsFixed(0)} (Exc.)';
    if (score >= 75) return '${score.toStringAsFixed(0)} (Good)';
    if (score >= 50) return '${score.toStringAsFixed(0)} (Avg.)';
    return '${score.toStringAsFixed(0)} (Needs Imp.)';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Generate initials fallback
    final initials = name
        .trim()
        .split(' ')
        .where((w) => w.isNotEmpty)
        .map((w) => w[0])
        .take(2)
        .join()
        .toUpperCase();

    final dashboardAsync = ref.watch(childDashboardProvider(childId));

    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: const BorderSide(color: AppColors.lineFaint),
      ),
      child: InkWell(
        onTap: () => onChildTap(childId),
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.all(14.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  CachedNetworkImage(
                    imageUrl: photo ?? '',
                    imageBuilder: (context, imageProvider) => CircleAvatar(
                      radius: 26,
                      backgroundImage: imageProvider,
                    ),
                    placeholder: (context, url) => CircleAvatar(
                      radius: 26,
                      backgroundColor: AppColors.blue.withOpacity(0.08),
                      child: Text(
                        initials.isEmpty ? 'C' : initials,
                        style: const TextStyle(
                          color: AppColors.blue,
                          fontWeight: FontWeight.bold,
                          fontSize: 15,
                        ),
                      ),
                    ),
                    errorWidget: (context, url, error) => CircleAvatar(
                      radius: 26,
                      backgroundColor: AppColors.blue.withOpacity(0.08),
                      child: Text(
                        initials.isEmpty ? 'C' : initials,
                        style: const TextStyle(
                          color: AppColors.blue,
                          fontWeight: FontWeight.bold,
                          fontSize: 15,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(
                              name,
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w700,
                                color: AppColors.ink,
                              ),
                            ),
                            const SizedBox(width: 6),
                            dashboardAsync.when(
                              data: (data) => Container(
                                width: 8,
                                height: 8,
                                decoration: BoxDecoration(
                                  color: data.isUnderperformer ? AppColors.yellow : AppColors.green,
                                  shape: BoxShape.circle,
                                ),
                              ),
                              error: (_, __) => Container(
                                width: 8,
                                height: 8,
                                decoration: const BoxDecoration(
                                  color: AppColors.red,
                                  shape: BoxShape.circle,
                                ),
                              ),
                              loading: () => Container(
                                width: 8,
                                height: 8,
                                decoration: const BoxDecoration(
                                  color: AppColors.lineSoft,
                                  shape: BoxShape.circle,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '${className ?? "No Class"} · ${relation ?? "Student"}',
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w500,
                            color: AppColors.muted,
                          ),
                        ),
                        if (schoolName != null && schoolName!.isNotEmpty) ...[
                          const SizedBox(height: 4),
                          Row(
                            children: [
                              const Icon(
                                Icons.school_outlined,
                                size: 11,
                                color: AppColors.muted,
                              ),
                              const SizedBox(width: 4),
                              Expanded(
                                child: Text(
                                  schoolName!,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 10,
                                    color: AppColors.muted,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                  const Icon(
                    Icons.arrow_forward_ios,
                    size: 12,
                    color: AppColors.lineSoft,
                  ),
                ],
              ),
              const SizedBox(height: 14),
              const Divider(height: 1, color: AppColors.lineFaint),
              const SizedBox(height: 12),
              dashboardAsync.when(
                data: (data) {
                  final attendanceAsync = ref.watch(childAttendanceProvider(childId));
                  final attendanceStr = attendanceAsync.when(
                    data: (a) => '${a.percentage.toStringAsFixed(0)}%',
                    error: (_, __) => '--',
                    loading: () => '...',
                  );
                  return Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      _buildCompactMetric(
                        'Attendance',
                        attendanceStr,
                        AppColors.green,
                      ),
                      _buildCompactMetric(
                        'Academics',
                        data.academicsPct != null ? '${data.academicsPct!.toStringAsFixed(0)}%' : '--',
                        AppColors.yellow,
                      ),
                      _buildCompactMetric(
                        'Behaviour',
                        _getBehaviourLabel(data.behaviourScore),
                        AppColors.blue,
                      ),
                    ],
                  );
                },
                error: (err, _) => Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    _buildCompactMetric('Attendance', '--', AppColors.lineSoft),
                    _buildCompactMetric('Academics', '--', AppColors.lineSoft),
                    _buildCompactMetric('Behaviour', '--', AppColors.lineSoft),
                  ],
                ),
                loading: () => Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    _buildCompactMetric('Attendance', '...', AppColors.lineSoft),
                    _buildCompactMetric('Academics', '...', AppColors.lineSoft),
                    _buildCompactMetric('Behaviour', '...', AppColors.lineSoft),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCompactMetric(String label, String value, Color color) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: const TextStyle(fontSize: 10, color: AppColors.muted, fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 2),
        Row(
          children: [
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            ),
            const SizedBox(width: 6),
            Text(
              value,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: AppColors.ink),
            ),
          ],
        )
      ],
    );
  }
}
