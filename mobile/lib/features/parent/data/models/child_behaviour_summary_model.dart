class ChildBehaviourSummaryModel {
  final double behaviourScore;
  final int positiveCount;
  final int negativeCount;
  final double totalWeightDelta;
  final List<ChildBehaviourLogModel> logs;

  const ChildBehaviourSummaryModel({
    required this.behaviourScore,
    required this.positiveCount,
    required this.negativeCount,
    required this.totalWeightDelta,
    required this.logs,
  });

  factory ChildBehaviourSummaryModel.fromJson(Map<String, dynamic> json) {
    final s = json['summary'] as Map<String, dynamic>? ?? {};
    final list = json['logs'] as List<dynamic>? ?? [];

    return ChildBehaviourSummaryModel(
      behaviourScore: (json['behaviourScore'] as num? ?? 100.0).toDouble(),
      positiveCount: s['positiveCount'] as int? ?? 0,
      negativeCount: s['negativeCount'] as int? ?? 0,
      totalWeightDelta: (s['totalWeightDelta'] as num? ?? 0.0).toDouble(),
      logs: list.map((l) => ChildBehaviourLogModel.fromJson(l as Map<String, dynamic>)).toList(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'behaviourScore': behaviourScore,
      'summary': {
        'positiveCount': positiveCount,
        'negativeCount': negativeCount,
        'totalWeightDelta': totalWeightDelta,
      },
      'logs': logs.map((l) => l.toJson()).toList(),
    };
  }
}

class ChildBehaviourLogModel {
  final int id;
  final String date;
  final String preset;
  final String? note;
  final String kind; // 'positive' or 'negative'
  final double weight;
  final String category;

  const ChildBehaviourLogModel({
    required this.id,
    required this.date,
    required this.preset,
    this.note,
    required this.kind,
    required this.weight,
    required this.category,
  });

  factory ChildBehaviourLogModel.fromJson(Map<String, dynamic> json) {
    return ChildBehaviourLogModel(
      id: json['id'] as int? ?? 0,
      date: json['date'] as String? ?? '',
      preset: json['preset'] as String? ?? '',
      note: json['note'] as String?,
      kind: json['kind'] as String? ?? 'positive',
      weight: (json['weight'] as num? ?? 0.0).toDouble(),
      category: json['category'] as String? ?? 'behaviour',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'date': date,
      'preset': preset,
      'note': note,
      'kind': kind,
      'weight': weight,
      'category': category,
    };
  }
}
