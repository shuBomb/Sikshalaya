class AssessmentType {
  final String code;
  final String label;
  final String sublabel;
  final String color;

  const AssessmentType({
    required this.code,
    required this.label,
    required this.sublabel,
    required this.color,
  });

  factory AssessmentType.fromJson(Map<String, dynamic> json) {
    return AssessmentType(
      code: json['code']?.toString() ?? '',
      label: json['label']?.toString() ?? '',
      sublabel: json['sublabel']?.toString() ?? '',
      color: json['color']?.toString() ?? 'blue',
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'code': code,
      'label': label,
      'sublabel': sublabel,
      'color': color,
    };
  }

  AssessmentType copyWith({
    String? code,
    String? label,
    String? sublabel,
    String? color,
  }) {
    return AssessmentType(
      code: code ?? this.code,
      label: label ?? this.label,
      sublabel: sublabel ?? this.sublabel,
      color: color ?? this.color,
    );
  }
}
