import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../../../../core/config/theme.dart';
import '../../providers/parent_finance_provider.dart';

class FinanceHistoryTab extends ConsumerWidget {
  const FinanceHistoryTab({super.key});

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
              child: const Icon(Icons.history, size: 48, color: AppColors.muted),
            ),
            const SizedBox(height: 24),
            const Text('No payment history found', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.ink)),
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
        child: Text('Select a specific child to view payment history', style: TextStyle(color: AppColors.muted)),
      );
    }

    final paymentsAsync = ref.watch(financePaymentsProvider(selectedChildId));

    return paymentsAsync.when(
      loading: () => const Center(child: CircularProgressIndicator(color: AppColors.blue)),
      error: (err, _) => Center(child: Text('Failed to load history: $err', style: const TextStyle(color: AppColors.red))),
      data: (payments) {
        if (payments.isEmpty) return _buildEmptyState();

        return ListView.builder(
          padding: const EdgeInsets.only(left: 16, right: 16, top: 16, bottom: 100),
          itemCount: payments.length,
          itemBuilder: (context, index) {
            final payment = payments[index];
            final amount = (payment['amount'] ?? 0).toDouble();
            final method = payment['method'] ?? 'Unknown';
            final refNum = payment['referenceNumber'] ?? 'N/A';
            
            DateTime? date;
            if (payment['date'] != null) {
              date = DateTime.tryParse(payment['date']);
            }
            final dateStr = date != null ? DateFormat('dd MMM yyyy, hh:mm a').format(date) : 'N/A';
            
            final statusRaw = payment['status'] ?? 'COMPLETED';
            
            String status = 'Completed';
            Color statusColor = AppColors.green;
            
            if (statusRaw == 'PENDING') {
              status = 'Pending Verification';
              statusColor = AppColors.yellow;
            } else if (statusRaw == 'FAILED') {
              status = 'Failed';
              statusColor = AppColors.red;
            }

            final receipt = payment['receipt'];
            final receiptNumber = receipt != null ? receipt['number'] : null;

            return Card(
              elevation: 0,
              margin: const EdgeInsets.only(bottom: 12),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
                side: const BorderSide(color: AppColors.lineFaint),
              ),
              child: Padding(
                padding: const EdgeInsets.all(16.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(
                          '₹${amount.toStringAsFixed(0)}',
                          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.ink),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                          decoration: BoxDecoration(
                            color: statusColor.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            status,
                            style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: statusColor),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        const Icon(Icons.calendar_today, size: 14, color: AppColors.muted),
                        const SizedBox(width: 8),
                        Text(dateStr, style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        const Icon(Icons.payment, size: 14, color: AppColors.muted),
                        const SizedBox(width: 8),
                        Text('Method: $method', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        const Icon(Icons.tag, size: 14, color: AppColors.muted),
                        const SizedBox(width: 8),
                        Text('Ref: $refNum', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                      ],
                    ),
                    if (receiptNumber != null) ...[
                      const Divider(height: 24),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('Receipt: $receiptNumber', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: AppColors.ink)),
                          TextButton(
                            onPressed: () {
                              // Switch to receipt tab logic could go here or download logic
                            },
                            style: TextButton.styleFrom(
                              padding: EdgeInsets.zero,
                              minimumSize: Size.zero,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            ),
                            child: const Text('View Receipt', style: TextStyle(fontSize: 12, color: AppColors.blue, fontWeight: FontWeight.bold)),
                          )
                        ],
                      )
                    ]
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }
}
