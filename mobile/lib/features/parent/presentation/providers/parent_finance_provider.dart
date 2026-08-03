import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/parent_finance_repository.dart';

import '../../../../../core/config/theme.dart';
import '../../../auth/presentation/providers/parent_providers.dart';

// 1. Selected Child Provider (null means "All Children" family view)
final selectedFinanceChildIdProvider = StateProvider<String?>((ref) => null);

// 2. Dashboard Provider
final financeDashboardProvider = FutureProvider.family<Map<String, dynamic>?, String?>((ref, childId) async {
  final repo = ref.watch(parentFinanceRepositoryProvider);
  
  if (childId != null) {
    return repo.getDashboard(childId);
  } else {
    // Aggregate for all children
    final sessionState = ref.watch(parentAuthSessionProvider);
    final children = sessionState.children;
    if (children.isEmpty) return null;
    
    double totalCharges = 0;
    double totalConcession = 0;
    double totalPaid = 0;
    double outstandingBalance = 0; // alias for grandTotalOutstanding
    double outstandingPrincipal = 0;
    double outstandingLateFee = 0;
    double overdueAmount = 0;
    double lateFeeAccrued = 0;
    
    for (var child in children) {
      final data = await repo.getDashboard(child.id.toString());
      if (data != null && data['summary'] != null) {
        final sum = data['summary'];
        totalCharges += (sum['totalCharges'] ?? 0).toDouble();
        totalConcession += (sum['totalConcession'] ?? 0).toDouble();
        totalPaid += (sum['totalPaid'] ?? 0).toDouble();
        outstandingBalance += (sum['outstandingBalance'] ?? sum['totalOutstanding'] ?? 0).toDouble();
        outstandingPrincipal += (sum['outstandingPrincipal'] ?? 0).toDouble();
        outstandingLateFee += (sum['outstandingLateFee'] ?? 0).toDouble();
        overdueAmount += (sum['overdueAmount'] ?? 0).toDouble();
        lateFeeAccrued += (sum['lateFeeAccrued'] ?? 0).toDouble();
      }
    }
    
    return {
      'summary': {
        'totalCharges': totalCharges,
        'totalConcession': totalConcession,
        'totalPaid': totalPaid,
        'outstandingBalance': outstandingBalance,
        'outstandingPrincipal': outstandingPrincipal,
        'outstandingLateFee': outstandingLateFee,
        'overdueAmount': overdueAmount,
        'lateFeeAccrued': lateFeeAccrued,
      },
      'isAggregated': true,
    };
  }
});

// 3. Installments Provider
final financeInstallmentsProvider = FutureProvider.family<List<dynamic>, String>((ref, studentId) async {
  final repo = ref.watch(parentFinanceRepositoryProvider);
  return repo.getInstallments(studentId);
});

// 4. Payments Provider
final financePaymentsProvider = FutureProvider.family<List<dynamic>, String>((ref, studentId) async {
  final repo = ref.watch(parentFinanceRepositoryProvider);
  return repo.getPayments(studentId);
});

// 5. Receipts Provider
final financeReceiptsProvider = FutureProvider.family<List<dynamic>, String>((ref, studentId) async {
  final repo = ref.watch(parentFinanceRepositoryProvider);
  return repo.getReceipts(studentId);
});
