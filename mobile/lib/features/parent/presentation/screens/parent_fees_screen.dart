import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/config/theme.dart';
import '../widgets/finance/child_selector.dart';
import '../widgets/finance/overview_tab.dart';
import '../widgets/finance/installments_tab.dart';
import '../widgets/finance/history_tab.dart';
import '../widgets/finance/receipts_tab.dart';
import '../providers/parent_finance_provider.dart';
import '../../../auth/presentation/providers/parent_providers.dart';

class ParentFeesScreen extends ConsumerStatefulWidget {
  const ParentFeesScreen({super.key});

  @override
  ConsumerState<ParentFeesScreen> createState() => _ParentFeesScreenState();
}

class _ParentFeesScreenState extends ConsumerState<ParentFeesScreen> {
  int _selectedTabIndex = 0;
  
  final List<String> _tabs = ['Overview', 'Installments', 'History', 'Receipts'];

  void _showOnlinePaymentPlaceholder() {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Container(
        padding: const EdgeInsets.all(32),
        decoration: const BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: AppColors.blue.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.account_balance_wallet_outlined, size: 48, color: AppColors.blue),
            ),
            const SizedBox(height: 24),
            const Text(
              'Online Payments',
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: AppColors.ink),
            ),
            const SizedBox(height: 12),
            const Text(
              'Secure online fee payments will be available in a future update.\nPlease contact the school office for payment for now.',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 13, color: AppColors.muted, height: 1.5),
            ),
            const SizedBox(height: 32),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () {
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Feature coming soon!')),
                  );
                },
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.blue,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                child: const Text('Notify Me When Available', style: TextStyle(fontWeight: FontWeight.bold)),
              ),
            )
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        title: const Text('Finance Hub', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
        backgroundColor: Colors.white,
        foregroundColor: AppColors.ink,
        elevation: 0,
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            onPressed: () {
              final selectedChildId = ref.read(selectedFinanceChildIdProvider);
              
              ref.invalidate(financeDashboardProvider(selectedChildId));
              
              if (selectedChildId != null) {
                ref.invalidate(financeInstallmentsProvider(selectedChildId));
                ref.invalidate(financePaymentsProvider(selectedChildId));
                ref.invalidate(financeReceiptsProvider(selectedChildId));
              } else {
                final sessionState = ref.read(parentAuthSessionProvider);
                for (var child in sessionState.children) {
                  final id = child.id.toString();
                  ref.invalidate(financeInstallmentsProvider(id));
                  ref.invalidate(financePaymentsProvider(id));
                  ref.invalidate(financeReceiptsProvider(id));
                }
              }
              
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Finance data refreshed'),
                  duration: Duration(seconds: 2),
                ),
              );
            },
          ),
        ],
      ),
      body: Column(
        children: [
          const SizedBox(height: 16),
          const FinanceChildSelector(),
          const SizedBox(height: 16),
          
          // Segmented Tabs
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: _tabs.asMap().entries.map((entry) {
                final isSelected = _selectedTabIndex == entry.key;
                return Padding(
                  padding: const EdgeInsets.only(right: 8.0),
                  child: ChoiceChip(
                    label: Text(
                      entry.value,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                        color: isSelected ? Colors.white : AppColors.muted,
                      ),
                    ),
                    selected: isSelected,
                    selectedColor: AppColors.blue,
                    backgroundColor: Colors.white,
                    onSelected: (val) {
                      if (val) setState(() => _selectedTabIndex = entry.key);
                    },
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 16),
          
          // Dynamic Content Area
          Expanded(
            child: _buildDynamicContent(),
          ),
        ],
      ),
      floatingActionButton: (_selectedTabIndex == 0 || _selectedTabIndex == 1) 
        ? FloatingActionButton.extended(
            onPressed: _showOnlinePaymentPlaceholder,
            backgroundColor: AppColors.blue,
            icon: const Icon(Icons.payment),
            label: const Text('Pay Online', style: TextStyle(fontWeight: FontWeight.bold)),
          )
        : null,
    );
  }

  Widget _buildDynamicContent() {
    switch (_selectedTabIndex) {
      case 0:
        return const FinanceOverviewTab();
      case 1:
        return const FinanceInstallmentsTab();
      case 2:
        return const FinanceHistoryTab();
      case 3:
        return const FinanceReceiptsTab();
      default:
        return const SizedBox.shrink();
    }
  }
}
