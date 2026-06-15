import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/providers/core_providers.dart';
import '../../data/datasources/marks_remote_data_source.dart';
import '../../data/models/assessment_model.dart';
import '../../data/models/assessment_type_model.dart';
import '../../data/repositories/marks_repository_impl.dart';
import '../../domain/repositories/marks_repository.dart';

final marksRemoteDataSourceProvider = Provider<MarksRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return MarksRemoteDataSource(apiClient);
});

final marksRepositoryProvider = Provider<MarksRepository>((ref) {
  final remoteDS = ref.watch(marksRemoteDataSourceProvider);
  return MarksRepositoryImpl(remoteDS);
});

final assessmentTypesProvider = FutureProvider<List<AssessmentType>>((ref) async {
  final repo = ref.watch(marksRepositoryProvider);
  final result = await repo.getAssessmentTypes();
  return result.fold(
    (failure) => throw failure,
    (types) => types,
  );
});

final assessmentProvider = FutureProvider.family<Assessment?, String>((ref, assessmentId) async {
  final repo = ref.watch(marksRepositoryProvider);
  final result = await repo.getAssessment(assessmentId);
  return result.fold(
    (failure) => throw failure,
    (assessment) => assessment,
  );
});
