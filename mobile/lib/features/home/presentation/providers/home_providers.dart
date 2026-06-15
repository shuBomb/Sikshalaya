import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/providers/core_providers.dart';
import '../../data/datasources/home_remote_data_source.dart';
import '../../data/repositories/home_repository_impl.dart';
import '../../domain/repositories/home_repository.dart';
import '../../data/models/pending_task_model.dart';

final homeRemoteDataSourceProvider = Provider<HomeRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return HomeRemoteDataSource(apiClient);
});

final homeRepositoryProvider = Provider<HomeRepository>((ref) {
  final remoteDS = ref.watch(homeRemoteDataSourceProvider);
  return HomeRepositoryImpl(remoteDS);
});

class PendingTasksNotifier extends StateNotifier<List<PendingTask>> {
  final HomeRepository _repository;
  PendingTasksNotifier(this._repository) : super([]) {
    load();
  }

  Future<void> load() async {
    final result = await _repository.getPendingTasks();
    state = result.fold(
      (failure) => <PendingTask>[],
      (tasks) => tasks,
    );
  }
}

final pendingTasksProvider = StateNotifierProvider<PendingTasksNotifier, List<PendingTask>>((ref) {
  final repo = ref.watch(homeRepositoryProvider);
  return PendingTasksNotifier(repo);
});
