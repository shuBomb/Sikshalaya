class ChildAttendanceSummaryModel {
  final double percentage;
  final int total;
  final int present;
  final int absent;
  final int late;
  final List<ChildAttendanceLogItem> history;

  const ChildAttendanceSummaryModel({
    required this.percentage,
    required this.total,
    required this.present,
    required this.absent,
    required this.late,
    required this.history,
  });

  factory ChildAttendanceSummaryModel.fromJson(Map<String, dynamic> json) {
    final t = json['totals'] as Map<String, dynamic>? ?? {};
    final hist = json['history'] as List<dynamic>? ?? [];

    return ChildAttendanceSummaryModel(
      percentage: (json['percentage'] as num? ?? 100.0).toDouble(),
      total: t['total'] as int? ?? 0,
      present: t['present'] as int? ?? 0,
      absent: t['absent'] as int? ?? 0,
      late: t['late'] as int? ?? 0,
      history: hist.map((h) => ChildAttendanceLogItem.fromJson(h as Map<String, dynamic>)).toList(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'percentage': percentage,
      'totals': {
        'total': total,
        'present': present,
        'absent': absent,
        'late': late,
      },
      'history': history.map((h) => h.toJson()).toList(),
    };
  }
}

class ChildAttendanceLogItem {
  final String date; // YYYY-MM-DD
  final String status; // 'present', 'absent', 'late'

  const ChildAttendanceLogItem({
    required this.date,
    required this.status,
  });

  factory ChildAttendanceLogItem.fromJson(Map<String, dynamic> json) {
    return ChildAttendanceLogItem(
      date: json['date'] as String? ?? '',
      status: json['status'] as String? ?? 'absent',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'date': date,
      'status': status,
    };
  }
}
