import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/constants/api_constants.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/providers/core_providers.dart';

final leaveApplicationProvider = StateNotifierProvider<LeaveApplicationNotifier, AsyncValue<void>>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return LeaveApplicationNotifier(apiClient);
});

final leaveHistoryProvider = FutureProvider.autoDispose<List<dynamic>>((ref) async {
  final apiClient = ref.watch(apiClientProvider);
  final response = await apiClient.get(ApiConstants.leaveApplications);
  return response.data['data'] as List<dynamic>;
});

class LeaveApplicationNotifier extends StateNotifier<AsyncValue<void>> {
  final ApiClient _apiClient;

  LeaveApplicationNotifier(this._apiClient) : super(const AsyncValue.data(null));

  Future<void> submitLeaveApplication({
    required String leaveType,
    required String startDate,
    required String endDate,
    required String reason,
  }) async {
    state = const AsyncValue.loading();
    try {
      await _apiClient.post(
        ApiConstants.leaveApplications,
        data: {
          'leaveType': leaveType,
          'startDate': startDate,
          'endDate': endDate,
          'reason': reason,
        },
      );
      state = const AsyncValue.data(null);
    } catch (e, stackTrace) {
      state = AsyncValue.error(e, stackTrace);
      rethrow;
    }
  }
}
