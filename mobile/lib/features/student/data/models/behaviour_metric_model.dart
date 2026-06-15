class BehaviourMetric {
  final int id;
  final String name;
  final String kind; // 'positive' | 'negative'
  final int weight;
  final String category; // 'behaviour' | 'academic'

  const BehaviourMetric({
    required this.id,
    required this.name,
    required this.kind,
    required this.weight,
    required this.category,
  });

  factory BehaviourMetric.fromJson(Map<String, dynamic> json) {
    return BehaviourMetric(
      id: json['id'] as int,
      name: json['name'] ?? '',
      kind: json['kind'] ?? 'positive',
      weight: (json['weight'] as num?)?.toInt() ?? 0,
      category: json['category'] ?? 'behaviour',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'kind': kind,
      'weight': weight,
      'category': category,
    };
  }

  BehaviourMetric copyWith({
    int? id,
    String? name,
    String? kind,
    int? weight,
    String? category,
  }) {
    return BehaviourMetric(
      id: id ?? this.id,
      name: name ?? this.name,
      kind: kind ?? this.kind,
      weight: weight ?? this.weight,
      category: category ?? this.category,
    );
  }
}
