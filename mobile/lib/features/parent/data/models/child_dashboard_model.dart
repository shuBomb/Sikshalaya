class ChildDashboardModel {
  final double? academicsPct;
  final double? punctualityPct;
  final double? behaviourScore;
  final bool isUnderperformer;
  final List<String> underperformerDims;
  final List<ChildNoticeModel> recentNotices;
  final List<ChildAssessmentShortModel> recentAssessments;

  const ChildDashboardModel({
    this.academicsPct,
    this.punctualityPct,
    this.behaviourScore,
    required this.isUnderperformer,
    required this.underperformerDims,
    required this.recentNotices,
    required this.recentAssessments,
  });

  factory ChildDashboardModel.fromJson(Map<String, dynamic> json) {
    final m = json['metrics'] as Map<String, dynamic>? ?? {};
    final noticesList = json['recentNotices'] as List<dynamic>? ?? [];
    final assessmentsList = json['recentAssessments'] as List<dynamic>? ?? [];

    return ChildDashboardModel(
      academicsPct: m['academicsPct'] != null ? (m['academicsPct'] as num).toDouble() : null,
      punctualityPct: m['punctualityPct'] != null ? (m['punctualityPct'] as num).toDouble() : null,
      behaviourScore: m['behaviourScore'] != null ? (m['behaviourScore'] as num).toDouble() : null,
      isUnderperformer: m['isUnderperformer'] as bool? ?? false,
      underperformerDims: List<String>.from(m['underperformerDims'] ?? []),
      recentNotices: noticesList.map((n) => ChildNoticeModel.fromJson(n as Map<String, dynamic>)).toList(),
      recentAssessments: assessmentsList.map((a) => ChildAssessmentShortModel.fromJson(a as Map<String, dynamic>)).toList(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'metrics': {
        'academicsPct': academicsPct,
        'punctualityPct': punctualityPct,
        'behaviourScore': behaviourScore,
        'isUnderperformer': isUnderperformer,
        'underperformerDims': underperformerDims,
      },
      'recentNotices': recentNotices.map((n) => n.toJson()).toList(),
      'recentAssessments': recentAssessments.map((a) => a.toJson()).toList(),
    };
  }
}

class ChildNoticeModel {
  final int id;
  final String title;
  final String body;
  final String priority;
  final DateTime createdAt;

  const ChildNoticeModel({
    required this.id,
    required this.title,
    required this.body,
    required this.priority,
    required this.createdAt,
  });

  factory ChildNoticeModel.fromJson(Map<String, dynamic> json) {
    return ChildNoticeModel(
      id: json['id'] as int? ?? 0,
      title: json['title'] as String? ?? '',
      body: json['body'] as String? ?? '',
      priority: json['priority'] as String? ?? 'normal',
      createdAt: json['createdAt'] != null
          ? DateTime.tryParse(json['createdAt'] as String) ?? DateTime.now()
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'title': title,
      'body': body,
      'priority': priority,
      'createdAt': createdAt.toIso8601String(),
    };
  }
}

class ChildAssessmentShortModel {
  final int assessmentId;
  final String title;
  final String subjectId;
  final dynamic marksObtained; // Can be num or String (e.g. "Absent")
  final double maxMarks;
  final DateTime conductedOn;

  const ChildAssessmentShortModel({
    required this.assessmentId,
    required this.title,
    required this.subjectId,
    required this.marksObtained,
    required this.maxMarks,
    required this.conductedOn,
  });

  factory ChildAssessmentShortModel.fromJson(Map<String, dynamic> json) {
    return ChildAssessmentShortModel(
      assessmentId: json['assessmentId'] as int? ?? 0,
      title: json['title'] as String? ?? '',
      subjectId: json['subjectId']?.toString() ?? '',
      marksObtained: json['marksObtained'],
      maxMarks: (json['maxMarks'] as num? ?? 100).toDouble(),
      conductedOn: json['conductedOn'] != null
          ? DateTime.tryParse(json['conductedOn'] as String) ?? DateTime.now()
          : DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'assessmentId': assessmentId,
      'title': title,
      'subjectId': subjectId,
      'marksObtained': marksObtained,
      'maxMarks': maxMarks,
      'conductedOn': conductedOn.toIso8601String(),
    };
  }
}
