import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../../core/config/theme.dart';
import '../../../../auth/presentation/providers/parent_providers.dart';
import '../../providers/parent_finance_provider.dart';

class FinanceChildSelector extends ConsumerWidget {
  const FinanceChildSelector({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final sessionState = ref.watch(parentAuthSessionProvider);
    final children = sessionState.children;
    final selectedChildId = ref.watch(selectedFinanceChildIdProvider);

    if (children.isEmpty) return const SizedBox.shrink();

    return SizedBox(
      height: 125,
      child: ListView.builder(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: children.length + 1,
        itemBuilder: (context, index) {
          final isAllChildren = index == 0;
          final isSelected = isAllChildren 
              ? selectedChildId == null 
              : selectedChildId == children[index - 1].id.toString();

          return GestureDetector(
            onTap: () {
              ref.read(selectedFinanceChildIdProvider.notifier).state = 
                  isAllChildren ? null : children[index - 1].id.toString();
            },
            child: Container(
              width: 140,
              margin: const EdgeInsets.only(right: 12, top: 4, bottom: 4),
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: isSelected ? AppColors.blue.withOpacity(0.1) : Colors.white,
                border: Border.all(
                  color: isSelected ? AppColors.blue : AppColors.lineFaint,
                  width: isSelected ? 1.5 : 1.0,
                ),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                mainAxisSize: MainAxisSize.min,
                children: [
                  CircleAvatar(
                    radius: 18,
                    backgroundColor: isAllChildren ? AppColors.blue.withOpacity(0.2) : AppColors.muted.withOpacity(0.1),
                    child: isAllChildren 
                        ? const Icon(Icons.family_restroom, size: 18, color: AppColors.blue)
                        : const Icon(Icons.person, size: 18, color: AppColors.muted),
                  ),
                  const SizedBox(height: 6),
                  Flexible(
                    child: Text(
                      isAllChildren ? 'All Children' : children[index - 1].name,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: isSelected ? FontWeight.bold : FontWeight.w600,
                        color: isSelected ? AppColors.blue : AppColors.ink,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      textAlign: TextAlign.center,
                    ),
                  ),
                  if (!isAllChildren) ...[
                    const SizedBox(height: 2),
                    Flexible(
                      child: Text(
                        children[index - 1].className ?? 'Unknown Class',
                        style: const TextStyle(fontSize: 10, color: AppColors.muted),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
