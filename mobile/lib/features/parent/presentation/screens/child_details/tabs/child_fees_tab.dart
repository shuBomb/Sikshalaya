import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:sikshalaya/core/config/theme.dart';
import 'package:sikshalaya/features/parent/presentation/providers/parent_providers.dart';

class ChildFeesTab extends ConsumerWidget {
  final int childId;
  const ChildFeesTab({super.key, required this.childId});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final feesAsync = ref.watch(childFeesProvider(childId));

    return RefreshIndicator(
      onRefresh: () => ref.refresh(childFeesProvider(childId).future),
      color: AppColors.blue,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16.0),
        child: feesAsync.when(
          loading: () => const Center(
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: 40.0),
              child: CircularProgressIndicator(color: AppColors.blue),
            ),
          ),
          error: (err, _) => Center(
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 40.0),
              child: Text(
                'Error loading fees: $err',
                style: const TextStyle(color: AppColors.red, fontSize: 13),
              ),
            ),
          ),
          data: (feeSummary) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Fee Summary Card
                Card(
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                    side: const BorderSide(color: AppColors.lineFaint),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(16.0),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Payment Summary',
                          style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                              color: AppColors.ink),
                        ),
                        const SizedBox(height: 16),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceAround,
                          children: [
                            _buildSumItem(
                                'Paid', feeSummary.paidAmount, AppColors.green),
                            _buildSumItem('Pending', feeSummary.pendingAmount,
                                AppColors.blue),
                            _buildSumItem('Overdue', feeSummary.overdueAmount,
                                AppColors.red),
                          ],
                        )
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 24),

                // Invoice List
                const Text(
                  'Term-wise Fee Details',
                  style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                      color: AppColors.ink),
                ),
                const SizedBox(height: 10),
                if (feeSummary.fees.isEmpty)
                  Card(
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                      side: const BorderSide(color: AppColors.lineFaint),
                    ),
                    child: const Padding(
                      padding: EdgeInsets.all(24.0),
                      child: Center(
                        child: Text(
                          'No fee invoices generated.',
                          style: TextStyle(
                              fontSize: 12,
                              color: AppColors.muted,
                              fontWeight: FontWeight.w500),
                        ),
                      ),
                    ),
                  )
                else
                  ...feeSummary.fees.map((termFee) {
                    final status = termFee.status.toLowerCase();
                    Color statusColor = AppColors.blue;
                    if (status == 'paid') statusColor = AppColors.green;
                    if (status == 'overdue') statusColor = AppColors.red;

                    final date =
                        DateTime.tryParse(termFee.dueDate) ?? DateTime.now();

                    return Card(
                      elevation: 0,
                      margin: const EdgeInsets.only(bottom: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                        side: const BorderSide(color: AppColors.lineFaint),
                      ),
                      child: ExpansionTile(
                        shape: const BorderShapeBorder(),
                        collapsedShape: const BorderShapeBorder(),
                        title: Text(
                          termFee.term,
                          style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.bold,
                              color: AppColors.ink),
                        ),
                        subtitle: Text(
                          'Due on ${date.day} ${_getMonthName(date.month)} ${date.year}',
                          style: const TextStyle(
                              fontSize: 10,
                              color: AppColors.muted,
                              fontWeight: FontWeight.w500),
                        ),
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                Text(
                                  '₹${termFee.totalAmount.toStringAsFixed(0)}',
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.bold,
                                    color: AppColors.ink,
                                  ),
                                ),
                                if (termFee.paidAmount > 0)
                                  Text(
                                    'Paid: ₹${termFee.paidAmount.toStringAsFixed(0)}',
                                    style: const TextStyle(
                                        fontSize: 9,
                                        color: AppColors.green,
                                        fontWeight: FontWeight.w600),
                                  ),
                              ],
                            ),
                            const SizedBox(width: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: statusColor.withOpacity(0.08),
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: Text(
                                status.toUpperCase(),
                                style: TextStyle(
                                  fontSize: 8,
                                  color: statusColor,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                            const SizedBox(width: 6),
                            const Icon(Icons.keyboard_arrow_down,
                                size: 18, color: AppColors.muted),
                          ],
                        ),
                        children: [
                          const Divider(height: 1, color: AppColors.lineFaint),
                          ...termFee.items.map((item) => Padding(
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 16.0, vertical: 10.0),
                                child: Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Text(
                                      item.name,
                                      style: const TextStyle(
                                          fontSize: 12,
                                          color: AppColors.muted,
                                          fontWeight: FontWeight.w500),
                                    ),
                                    Text(
                                      '₹${item.amount.toStringAsFixed(2)}',
                                      style: const TextStyle(
                                          fontSize: 12,
                                          color: AppColors.ink,
                                          fontWeight: FontWeight.bold),
                                    ),
                                  ],
                                ),
                              )),
                        ],
                      ),
                    );
                  }),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _buildSumItem(String label, double val, Color color) {
    return Column(
      children: [
        Text(
          '₹${val.toStringAsFixed(0)}',
          style: const TextStyle(
              fontSize: 15, fontWeight: FontWeight.bold, color: AppColors.ink),
        ),
        const SizedBox(height: 2),
        Row(
          children: [
            Container(
              width: 8,
              height: 8,
              decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            ),
            const SizedBox(width: 6),
            Text(
              label,
              style: const TextStyle(
                  fontSize: 11,
                  color: AppColors.muted,
                  fontWeight: FontWeight.w600),
            )
          ],
        )
      ],
    );
  }

  String _getMonthName(int month) {
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec'
    ];
    if (month >= 1 && month <= 12) return months[month - 1];
    return '';
  }
}

class BorderShapeBorder extends ShapeBorder {
  const BorderShapeBorder();
  @override
  EdgeInsetsGeometry get dimensions => EdgeInsets.zero;
  @override
  Path getInnerPath(Rect rect, {TextDirection? textDirection}) => Path();
  @override
  Path getOuterPath(Rect rect, {TextDirection? textDirection}) => Path();
  @override
  void paint(Canvas canvas, Rect rect, {TextDirection? textDirection}) {}
  @override
  ShapeBorder scale(double t) => this;
}
