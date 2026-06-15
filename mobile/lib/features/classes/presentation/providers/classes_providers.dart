import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/providers/core_providers.dart';
import '../../data/datasources/classes_remote_data_source.dart';
import '../../data/models/chapter_model.dart';
import '../../data/models/class_info_model.dart';
import '../../data/repositories/classes_repository_impl.dart';
import '../../domain/repositories/classes_repository.dart';

final classesRemoteDataSourceProvider = Provider<ClassesRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return ClassesRemoteDataSource(apiClient);
});

final classesRepositoryProvider = Provider<ClassesRepository>((ref) {
  final remoteDS = ref.watch(classesRemoteDataSourceProvider);
  return ClassesRepositoryImpl(remoteDS);
});

class ClassListNotifier extends StateNotifier<List<ClassInfo>> {
  final ClassesRepository _repository;

  ClassListNotifier(this._repository) : super([]) {
    loadClasses();
  }

  Future<void> loadClasses() async {
    final result = await _repository.getClasses();
    result.fold(
      (failure) => {},
      (classes) => state = classes,
    );
  }
}

final classListProvider = StateNotifierProvider<ClassListNotifier, List<ClassInfo>>((ref) {
  final repo = ref.watch(classesRepositoryProvider);
  return ClassListNotifier(repo);
});

final chaptersProvider = FutureProvider.family<List<Chapter>, String>((ref, classId) async {
  final repo = ref.watch(classesRepositoryProvider);
  final result = await repo.getChapters(classId);
  return result.fold(
    (failure) => throw failure,
    (chapters) => chapters,
  );
});
