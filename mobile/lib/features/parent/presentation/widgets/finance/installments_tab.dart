import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../../../../core/config/theme.dart';
import '../../providers/parent_finance_provider.dart';

class FinanceInstallmentsTab extends ConsumerWidget {
  const FinanceInstallmentsTab({super.key});

  Color _getStatusColor(String status) {
    switch (status) {
      case 'PAID':
        return AppColors.green;
      case 'PARTIALLY_PAID':
        return AppColors.blue;
      case 'OVERDUE':
        return AppColors.red;
      default:
        return AppColors.yellow;
    }
  }

  Widget _buildEmptyState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: AppColors.muted.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.calendar_today, size: 48, color: AppColors.muted),
            ),
            const SizedBox(height: 24),
            const Text('No fee schedule available yet.', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.ink)),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final selectedChildId = ref.watch(selectedFinanceChildIdProvider);

    if (selectedChildId == null) {
      return const Center(
        child: Text('Select a specific child to view installments', style: TextStyle(color: AppColors.muted)),
      );
    }

    final installmentsAsync = ref.watch(financeInstallmentsProvider(selectedChildId));

    return installmentsAsync.when(
      loading: () => const Center(child: CircularProgressIndicator(color: AppColors.blue)),
      error: (err, _) => Center(child: Text('Failed to load installments: $err', style: const TextStyle(color: AppColors.red))),
      data: (installments) {
        if (installments.isEmpty) return _buildEmptyState();

        final groupedInstallments = <String, List<Map<String, dynamic>>>{};
        for (final inst in installments) {
          final name = inst['name'] ?? 'Installment';
          groupedInstallments.putIfAbsent(name, () => []).add(inst);
        }
        
        final groupKeys = groupedInstallments.keys.toList();

        return ListView.builder(
          padding: const EdgeInsets.only(left: 16, right: 16, top: 16, bottom: 100),
          itemCount: groupKeys.length,
          itemBuilder: (context, index) {
            final groupName = groupKeys[index];
            final groupItems = groupedInstallments[groupName]!;
            
            double totalNet = 0;
            double totalRemaining = 0;
            DateTime? dueDate;
            
            bool hasOverdue = false;
            bool hasPartial = false;
            
            for (var item in groupItems) {
              totalNet += (item['netAmount'] ?? 0).toDouble();
              totalRemaining += (item['remainingAmount'] ?? 0).toDouble();
              final s = item['displayStatus'] ?? 'UPCOMING';
              if (s == 'OVERDUE') hasOverdue = true;
              if (s == 'PARTIALLY_PAID') hasPartial = true;
              
              if (dueDate == null && item['dueDate'] != null) {
                dueDate = DateTime.tryParse(item['dueDate']);
              }
            }
            
            String status = 'UPCOMING';
            if (hasOverdue) {
              status = 'OVERDUE';
            } else if (hasPartial || (totalRemaining > 0 && totalRemaining < totalNet)) {
              status = 'PARTIALLY_PAID';
            } else if (totalRemaining == 0) {
              status = 'PAID';
            }
            
            final color = _getStatusColor(status);
            final dateStr = dueDate != null ? DateFormat('dd MMM yyyy').format(dueDate) : 'N/A';

            return IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Timeline line & dot
                  Column(
                    children: [
                      Container(
                        width: 12,
                        height: 12,
                        margin: const EdgeInsets.only(top: 24),
                        decoration: BoxDecoration(
                          color: color,
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 2),
                        ),
                      ),
                      if (index != groupKeys.length - 1)
                        Expanded(
                          child: Container(
                            width: 2,
                            color: AppColors.lineFaint,
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(width: 12),
                  // Card content
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: 16.0),
                      child: Card(
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                          side: BorderSide(color: color.withOpacity(0.3)),
                        ),
                        child: Theme(
                          data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
                          child: ExpansionTile(
                            tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                            title: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Text(
                                  groupName,
                                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: AppColors.ink),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: color.withOpacity(0.1),
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                  child: Text(
                                    status.replaceAll('_', ' '),
                                    style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: color),
                                  ),
                                ),
                              ],
                            ),
                            subtitle: Padding(
                              padding: const EdgeInsets.only(top: 8.0),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Text('Due: $dateStr', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                                  Text('₹${totalNet.toStringAsFixed(0)}', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: AppColors.ink)),
                                ],
                              ),
                            ),
                            children: [
                              Container(
                                padding: const EdgeInsets.all(16),
                                decoration: const BoxDecoration(
                                  color: AppColors.bg,
                                  borderRadius: BorderRadius.vertical(bottom: Radius.circular(12)),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.stretch,
                                  children: [
                                    const Text('Fee Breakdown', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: AppColors.ink)),
                                    const SizedBox(height: 8),
                                    ...groupItems.map((item) {
                                      final headName = item['feeHeadName'] ?? 'General Fee';
                                      final amt = (item['netAmount'] ?? 0).toDouble();
                                      return Padding(
                                        padding: const EdgeInsets.only(bottom: 4.0),
                                        child: Row(
                                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                          children: [
                                            Text(headName, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                                            Text('₹${amt.toStringAsFixed(0)}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AppColors.ink)),
                                          ],
                                        ),
                                      );
                                    }),
                                    const Divider(height: 16),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      children: [
                                        const Text('Remaining Balance', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: AppColors.red)),
                                        Text('₹${totalRemaining.toStringAsFixed(0)}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: AppColors.red)),
                                      ],
                                    ),
                                  ],
                                ),
                              )
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }
}
