class ChildFeeSummaryModel {
  final double totalAmount;
  final double paidAmount;
  final double pendingAmount;
  final double overdueAmount;
  final List<ChildFeeTermModel> fees;

  const ChildFeeSummaryModel({
    required this.totalAmount,
    required this.paidAmount,
    required this.pendingAmount,
    required this.overdueAmount,
    required this.fees,
  });

  factory ChildFeeSummaryModel.fromJson(Map<String, dynamic> json) {
    final s = json['summary'] as Map<String, dynamic>? ?? {};
    final list = json['fees'] as List<dynamic>? ?? [];

    return ChildFeeSummaryModel(
      totalAmount: (s['totalAmount'] as num? ?? 0).toDouble(),
      paidAmount: (s['paidAmount'] as num? ?? 0).toDouble(),
      pendingAmount: (s['pendingAmount'] as num? ?? 0).toDouble(),
      overdueAmount: (s['overdueAmount'] as num? ?? 0).toDouble(),
      fees: list.map((f) => ChildFeeTermModel.fromJson(f as Map<String, dynamic>)).toList(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'summary': {
        'totalAmount': totalAmount,
        'paidAmount': paidAmount,
        'pendingAmount': pendingAmount,
        'overdueAmount': overdueAmount,
      },
      'fees': fees.map((f) => f.toJson()).toList(),
    };
  }
}

class ChildFeeTermModel {
  final int id;
  final String term;
  final String dueDate;
  final double totalAmount;
  final double paidAmount;
  final String status; // 'paid', 'pending', 'overdue'
  final List<ChildFeeItemModel> items;

  const ChildFeeTermModel({
    required this.id,
    required this.term,
    required this.dueDate,
    required this.totalAmount,
    required this.paidAmount,
    required this.status,
    required this.items,
  });

  factory ChildFeeTermModel.fromJson(Map<String, dynamic> json) {
    final itemList = json['items'] as List<dynamic>? ?? [];
    return ChildFeeTermModel(
      id: json['id'] as int? ?? 0,
      term: json['term'] as String? ?? '',
      dueDate: json['dueDate'] as String? ?? '',
      totalAmount: (json['totalAmount'] as num? ?? 0).toDouble(),
      paidAmount: (json['paidAmount'] as num? ?? 0).toDouble(),
      status: json['status'] as String? ?? 'pending',
      items: itemList.map((i) => ChildFeeItemModel.fromJson(i as Map<String, dynamic>)).toList(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'term': term,
      'dueDate': dueDate,
      'totalAmount': totalAmount,
      'paidAmount': paidAmount,
      'status': status,
      'items': items.map((i) => i.toJson()).toList(),
    };
  }
}

class ChildFeeItemModel {
  final String name;
  final double amount;

  const ChildFeeItemModel({
    required this.name,
    required this.amount,
  });

  factory ChildFeeItemModel.fromJson(Map<String, dynamic> json) {
    return ChildFeeItemModel(
      name: (json['label'] as String?) ?? (json['name'] as String?) ?? 'Fee Item',
      amount: (json['amount'] as num? ?? 0).toDouble(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'name': name,
      'amount': amount,
    };
  }
}
