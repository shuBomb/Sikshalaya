import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/providers/core_providers.dart';
import '../../data/datasources/insights_remote_data_source.dart';
import '../../data/repositories/insights_repository_impl.dart';
import '../../domain/repositories/insights_repository.dart';
import '../../data/models/student_overview_entry_model.dart';

final insightsRemoteDataSourceProvider = Provider<InsightsRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return InsightsRemoteDataSource(apiClient);
});

final insightsRepositoryProvider = Provider<InsightsRepository>((ref) {
  final remoteDS = ref.watch(insightsRemoteDataSourceProvider);
  return InsightsRepositoryImpl(remoteDS);
});

final studentOverviewProvider = FutureProvider<Map<String, List<StudentOverviewEntry>>>((ref) async {
  final repo = ref.watch(insightsRepositoryProvider);
  final result = await repo.getOverview();
  return result.fold(
    (failure) => throw failure,
    (overview) => overview,
  );
});
