import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import 'package:open_filex/open_filex.dart';
import 'package:share_plus/share_plus.dart';
import '../../../../../core/config/theme.dart';
import '../../providers/parent_finance_provider.dart';
import '../../../data/parent_finance_repository.dart';

class FinanceReceiptsTab extends ConsumerWidget {
  const FinanceReceiptsTab({super.key});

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
              child: const Icon(Icons.receipt_long, size: 48, color: AppColors.muted),
            ),
            const SizedBox(height: 24),
            const Text('Receipts will appear here after payments', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: AppColors.ink)),
          ],
        ),
      ),
    );
  }

  String _extractAcademicYear(String receiptNumber, String? dateStr) {
    try {
      final parts = receiptNumber.split('/');
      if (parts.length >= 2) {
        return parts[1];
      }
    } catch (_) {}
    
    if (dateStr != null) {
      try {
        final date = DateTime.parse(dateStr);
        return date.year.toString();
      } catch (_) {}
    }
    return 'Unknown Year';
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final selectedChildId = ref.watch(selectedFinanceChildIdProvider);

    if (selectedChildId == null) {
      return const Center(
        child: Text('Select a specific child to view receipts', style: TextStyle(color: AppColors.muted)),
      );
    }

    final receiptsAsync = ref.watch(financeReceiptsProvider(selectedChildId));

    return receiptsAsync.when(
      loading: () => const Center(child: CircularProgressIndicator(color: AppColors.blue)),
      error: (err, _) => Center(child: Text('Failed to load receipts: $err', style: const TextStyle(color: AppColors.red))),
      data: (receipts) {
        if (receipts.isEmpty) return _buildEmptyState();

        // Group by academic year
        final groupedReceipts = <String, List<dynamic>>{};
        for (var receipt in receipts) {
          final year = _extractAcademicYear(receipt['receiptNumber'] ?? '', receipt['date']);
          if (!groupedReceipts.containsKey(year)) {
            groupedReceipts[year] = [];
          }
          groupedReceipts[year]!.add(receipt);
        }

        return ListView.builder(
          padding: const EdgeInsets.only(left: 16, right: 16, top: 16, bottom: 100),
          itemCount: groupedReceipts.length,
          itemBuilder: (context, index) {
            final year = groupedReceipts.keys.elementAt(index);
            final yearReceipts = groupedReceipts[year]!;

            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 12.0),
                  child: Text(
                    year,
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: AppColors.ink),
                  ),
                ),
                ...yearReceipts.map((receipt) {
                  return _ReceiptCard(
                    receipt: receipt,
                    studentId: selectedChildId,
                  );
                }).toList(),
                const SizedBox(height: 16),
              ],
            );
          },
        );
      },
    );
  }
}

class _ReceiptCard extends ConsumerStatefulWidget {
  final dynamic receipt;
  final String studentId;

  const _ReceiptCard({required this.receipt, required this.studentId});

  @override
  ConsumerState<_ReceiptCard> createState() => _ReceiptCardState();
}

class _ReceiptCardState extends ConsumerState<_ReceiptCard> {
  bool _isDownloading = false;

  Future<String?> _downloadPdf() async {
    final receiptId = widget.receipt['id'] ?? widget.receipt['receiptId'];
    if (receiptId == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Invalid receipt ID')),
      );
      return null;
    }

    final number = widget.receipt['receiptNumber'] ?? 'Receipt';
    final safeName = number.replaceAll('/', '_') + '.pdf';

    setState(() {
      _isDownloading = true;
    });

    try {
      final repo = ref.read(parentFinanceRepositoryProvider);
      final path = await repo.downloadReceiptPdf(widget.studentId, receiptId.toString(), safeName);
      return path;
    } finally {
      if (mounted) {
        setState(() {
          _isDownloading = false;
        });
      }
    }
  }

  Future<void> _handleView() async {
    final path = await _downloadPdf();
    if (path != null) {
      await OpenFilex.open(path);
    } else {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to open receipt')),
        );
      }
    }
  }

  Future<void> _handleDownload() async {
    final path = await _downloadPdf();
    if (path != null && mounted) {
      String downloadPath = path;
      if (Platform.isAndroid) {
        try {
          final externalDir = Directory('/storage/emulated/0/Download');
          if (await externalDir.exists()) {
            final fileName = path.split('/').last;
            final newFile = await File(path).copy('${externalDir.path}/$fileName');
            downloadPath = newFile.path;
          }
        } catch (e) {
          debugPrint('Failed to copy to Downloads: $e');
        }
      } else if (Platform.isIOS) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Use the Share button to save to Files on iOS.')),
        );
      }
      
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Receipt saved to $downloadPath')),
        );
      }
    } else if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Failed to download receipt')),
      );
    }
  }

  Future<void> _handleShare() async {
    final path = await _downloadPdf();
    if (path != null) {
      final xFile = XFile(path);
      await Share.shareXFiles([xFile], text: 'Fee Receipt ${widget.receipt['receiptNumber']}');
    } else if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Failed to share receipt')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final number = widget.receipt['receiptNumber'] ?? 'Unknown';
    final amount = (widget.receipt['amount'] ?? 0).toDouble();
    final method = widget.receipt['paymentMethod'] ?? 'CASH';
    
    DateTime? date;
    if (widget.receipt['date'] != null) {
      date = DateTime.tryParse(widget.receipt['date']);
    }
    final dateStr = date != null ? DateFormat('dd MMM yyyy').format(date) : 'N/A';

    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 8),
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
                  number,
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: AppColors.ink),
                ),
                Text(
                  '₹${amount.toStringAsFixed(0)}',
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: AppColors.ink),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text('$dateStr • $method', style: const TextStyle(fontSize: 12, color: AppColors.muted)),
                if (_isDownloading)
                  const SizedBox(
                    width: 20,
                    height: 20,
                    child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.red),
                  )
                else
                  const Icon(Icons.picture_as_pdf_outlined, size: 20, color: AppColors.red),
              ],
            ),
            const Divider(height: 24),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceAround,
              children: [
                TextButton.icon(
                  onPressed: _isDownloading ? null : _handleView,
                  icon: const Icon(Icons.visibility_outlined, size: 16, color: AppColors.blue),
                  label: const Text('View', style: TextStyle(fontSize: 12, color: AppColors.blue)),
                ),
                TextButton.icon(
                  onPressed: _isDownloading ? null : _handleDownload,
                  icon: const Icon(Icons.download_outlined, size: 16, color: AppColors.blue),
                  label: const Text('Download', style: TextStyle(fontSize: 12, color: AppColors.blue)),
                ),
                TextButton.icon(
                  onPressed: _isDownloading ? null : _handleShare,
                  icon: const Icon(Icons.share_outlined, size: 16, color: AppColors.blue),
                  label: const Text('Share', style: TextStyle(fontSize: 12, color: AppColors.blue)),
                ),
              ],
            )
          ],
        ),
      ),
    );
  }
}
