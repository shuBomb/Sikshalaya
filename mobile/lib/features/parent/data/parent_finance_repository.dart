import 'dart:convert';
import 'dart:io';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_flutter/hive_flutter.dart';
import 'package:path_provider/path_provider.dart';
import 'package:dio/dio.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/providers/core_providers.dart';

final parentFinanceRepositoryProvider = Provider<ParentFinanceRepository>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return ParentFinanceRepository(apiClient);
});

class ParentFinanceRepository {
  final ApiClient _apiClient;
  final Box _cacheBox = Hive.box('parent_finance_cache');

  ParentFinanceRepository(this._apiClient);

  // Helper to manage Hive caching
  Future<dynamic> _fetchWithCache(String endpoint, String cacheKey) async {
    // 1. Get from cache first
    final cachedData = _cacheBox.get(cacheKey);
    
    // 2. Fetch fresh data in the background if possible, or wait if no cache
    try {
      final response = await _apiClient.get(endpoint);
      if (response.data != null && response.data['success'] == true) {
        final data = response.data['data'];
        await _cacheBox.put(cacheKey, jsonEncode(data));
        return data; // Return fresh data
      }
    } catch (e) {
      if (cachedData == null) rethrow;
    }
    
    // 3. Fallback to cache
    if (cachedData != null) {
      return jsonDecode(cachedData);
    }
    return null;
  }

  Future<Map<String, dynamic>?> getDashboard(String studentId) async {
    final endpoint = '/parent/child/$studentId/finance/dashboard';
    final cacheKey = '${studentId}_dashboard';
    final data = await _fetchWithCache(endpoint, cacheKey);
    return data != null ? Map<String, dynamic>.from(data) : null;
  }

  Future<List<dynamic>> getInstallments(String studentId) async {
    final endpoint = '/parent/child/$studentId/finance/installments';
    final cacheKey = '${studentId}_installments';
    final data = await _fetchWithCache(endpoint, cacheKey);
    return data != null ? List<dynamic>.from(data) : [];
  }

  Future<List<dynamic>> getPayments(String studentId) async {
    final endpoint = '/parent/child/$studentId/finance/payments';
    final cacheKey = '${studentId}_payments';
    final data = await _fetchWithCache(endpoint, cacheKey);
    return data != null ? List<dynamic>.from(data) : [];
  }

  Future<List<dynamic>> getReceipts(String studentId) async {
    final endpoint = '/parent/child/$studentId/finance/receipts';
    final cacheKey = '${studentId}_receipts';
    final data = await _fetchWithCache(endpoint, cacheKey);
    return data != null ? List<dynamic>.from(data) : [];
  }

  Future<String?> downloadReceiptPdf(String studentId, String receiptId, String fileName) async {
    final endpoint = '/parent/child/$studentId/finance/receipts/$receiptId/download';
    try {
      final response = await _apiClient.get<List<int>>(
        endpoint,
        options: Options(responseType: ResponseType.bytes),
      );
      
      if (response.statusCode == 200 && response.data != null) {
        final dir = await getApplicationDocumentsDirectory();
        final file = File('${dir.path}/$fileName');
        await file.writeAsBytes(response.data!);
        return file.path;
      }
    } catch (e) {
      print('Download error: $e');
    }
    return null;
  }
}
