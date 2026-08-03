class ChildModel {
  final int id;
  final String name;
  final String? photo;
  final String? className;
  final String? relation;
  final String? schoolName;

  const ChildModel({
    required this.id,
    required this.name,
    this.photo,
    this.className,
    this.relation,
    this.schoolName,
  });

  factory ChildModel.fromJson(Map<String, dynamic> json) {
    // Parse school name safely
    String? sName;
    if (json['school'] is Map) {
      sName = json['school']['name'] as String?;
    } else if (json['schoolName'] is String) {
      sName = json['schoolName'] as String?;
    }

    return ChildModel(
      id: json['id'] as int? ?? 0,
      name: json['name'] as String? ?? '',
      photo: json['photo'] as String?,
      className: json['className'] as String?,
      relation: json['relation'] as String?,
      schoolName: sName,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'photo': photo,
      'className': className,
      'relation': relation,
      'schoolName': schoolName,
      'school': schoolName != null ? {'name': schoolName} : null,
    };
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ChildModel && id == other.id && name == other.name;

  @override
  int get hashCode => id.hashCode ^ name.hashCode;
}
