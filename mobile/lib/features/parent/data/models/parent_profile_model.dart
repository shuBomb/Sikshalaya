class ParentProfileModel {
  final int id;
  final String name;
  final String email;
  final String phone;
  final String? avatar;
  final String? avatarUrl;

  const ParentProfileModel({
    required this.id,
    required this.name,
    required this.email,
    required this.phone,
    this.avatar,
    this.avatarUrl,
  });

  factory ParentProfileModel.fromJson(Map<String, dynamic> json) {
    return ParentProfileModel(
      id: json['id'] as int? ?? 0,
      name: json['name'] as String? ?? '',
      email: json['email'] as String? ?? '',
      phone: json['phone'] as String? ?? '',
      avatar: json['avatar'] as String?,
      avatarUrl: json['avatarUrl'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'email': email,
      'phone': phone,
      'avatar': avatar,
      'avatarUrl': avatarUrl,
    };
  }

  ParentProfileModel copyWith({
    int? id,
    String? name,
    String? email,
    String? phone,
    String? avatar,
    String? avatarUrl,
  }) {
    return ParentProfileModel(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      phone: phone ?? this.phone,
      avatar: avatar ?? this.avatar,
      avatarUrl: avatarUrl ?? this.avatarUrl,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ParentProfileModel &&
          id == other.id &&
          name == other.name &&
          email == other.email &&
          phone == other.phone &&
          avatar == other.avatar &&
          avatarUrl == other.avatarUrl;

  @override
  int get hashCode =>
      id.hashCode ^
      name.hashCode ^
      email.hashCode ^
      phone.hashCode ^
      avatar.hashCode ^
      avatarUrl.hashCode;
}
