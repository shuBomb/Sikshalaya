import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../../core/config/theme.dart';
import '../../providers/parent_finance_provider.dart';

class FinanceOverviewTab extends ConsumerWidget {
  const FinanceOverviewTab({super.key});

  Widget _buildHealthIndicator(double overdueAmount) {
    Color color;
    IconData icon;
    String title;
    String subtitle;

    if (overdueAmount == 0) {
      color = AppColors.green;
      icon = Icons.check_circle;
      title = 'Excellent';
      subtitle = 'No overdue installments';
    } else if (overdueAmount <= 5000) {
      // Assuming a threshold for attention
      color = AppColors.yellow;
      icon = Icons.warning_rounded;
      title = 'Attention Required';
      subtitle = 'You have overdue installments';
    } else {
      color = AppColors.red;
      icon = Icons.error_rounded;
      title = 'Immediate Action Needed';
      subtitle = 'Multiple overdue installments';
    }

    return Container(
      padding: const EdgeInsets.all(16),
      margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: color.withOpacity(0.08),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Row(
        children: [
          Icon(icon, color: color, size: 28),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: color),
                ),
                Text(
                  subtitle,
                  style: TextStyle(fontSize: 12, color: color.withOpacity(0.8), fontWeight: FontWeight.w500),
                ),
              ],
            ),
          )
        ],
      ),
    );
  }

  Widget _buildStatCard(String label, double amount, Color color, {bool isHighlight = false, Widget? extraContent}) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: isHighlight ? color : Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: isHighlight ? color : AppColors.lineFaint),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w600,
              color: isHighlight ? Colors.white.withOpacity(0.9) : AppColors.muted,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            '₹${amount.toStringAsFixed(0)}',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.bold,
              color: isHighlight ? Colors.white : AppColors.ink,
            ),
          ),
          if (extraContent != null) ...[
            const SizedBox(height: 8),
            extraContent,
          ],
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final selectedChildId = ref.watch(selectedFinanceChildIdProvider);
    final dashboardAsync = ref.watch(financeDashboardProvider(selectedChildId));

    return dashboardAsync.when(
      loading: () => const Center(child: CircularProgressIndicator(color: AppColors.blue)),
      error: (err, _) => Center(
        child: Text('Failed to load dashboard: $err', style: const TextStyle(color: AppColors.red)),
      ),
      data: (data) {
        if (data == null) {
          return const Center(child: Text('No data available'));
        }

        final summary = data['summary'];
        final totalCharges = (summary['totalCharges'] ?? 0).toDouble();
        final paid = (summary['totalPaid'] ?? 0).toDouble();
        final outstanding = (summary['outstandingBalance'] ?? 0).toDouble();
        final outstandingPrincipal = (summary['outstandingPrincipal'] ?? 0).toDouble();
        final outstandingLateFee = (summary['outstandingLateFee'] ?? 0).toDouble();
        final overdue = (summary['overdueAmount'] ?? 0).toDouble();
        final concession = (summary['totalConcession'] ?? 0).toDouble();
        
        double progress = 0;
        final netCharges = totalCharges - concession;
        if (netCharges > 0) {
          progress = (paid / netCharges).clamp(0.0, 1.0);
        }

        Widget? breakdownWidget;
        if (outstandingLateFee > 0) {
          breakdownWidget = Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(height: 1, color: Colors.white.withOpacity(0.3), margin: const EdgeInsets.symmetric(vertical: 4)),
              Text(
                'Fee: ₹${outstandingPrincipal.toStringAsFixed(0)}',
                style: TextStyle(fontSize: 11, color: Colors.white.withOpacity(0.9)),
              ),
              Text(
                'Late Fine: ₹${outstandingLateFee.toStringAsFixed(0)}',
                style: const TextStyle(fontSize: 11, color: Colors.white, fontWeight: FontWeight.bold),
              ),
            ],
          );
        }

        return SingleChildScrollView(
          padding: const EdgeInsets.only(bottom: 100),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _buildHealthIndicator(overdue),
              
              Padding(
                padding: const EdgeInsets.all(16.0),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(child: _buildStatCard('Outstanding', outstanding, AppColors.red, isHighlight: true, extraContent: breakdownWidget)),
                    const SizedBox(width: 12),
                    Expanded(child: _buildStatCard('Paid This Year', paid, AppColors.green)),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16.0),
                child: Row(
                  children: [
                    Expanded(child: _buildStatCard('Overdue', overdue, AppColors.yellow)),
                    const SizedBox(width: 12),
                    Expanded(child: _buildStatCard('Concessions', concession, AppColors.blue)),
                  ],
                ),
              ),
              
              const SizedBox(height: 24),
              
              // Progress Ring
              Container(
                margin: const EdgeInsets.symmetric(horizontal: 16),
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.lineFaint),
                ),
                child: Column(
                  children: [
                    const Text('Overall Payment Progress', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: AppColors.ink)),
                    const SizedBox(height: 24),
                    SizedBox(
                      height: 120,
                      width: 120,
                      child: Stack(
                        fit: StackFit.expand,
                        children: [
                          CircularProgressIndicator(
                            value: progress,
                            strokeWidth: 12,
                            backgroundColor: AppColors.lineFaint,
                            color: progress == 1.0 ? AppColors.green : AppColors.blue,
                          ),
                          Center(
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Text(
                                  '${(progress * 100).toStringAsFixed(0)}%',
                                  style: const TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: AppColors.ink),
                                ),
                                const Text('Paid', style: TextStyle(fontSize: 10, color: AppColors.muted)),
                              ],
                            ),
                          )
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('Paid: ₹${paid.toStringAsFixed(0)}', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                        Text('Total: ₹${netCharges.toStringAsFixed(0)}', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                      ],
                    )
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
