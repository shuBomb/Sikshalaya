import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/providers/core_providers.dart';
import '../../data/datasources/student_remote_data_source.dart';
import '../../data/models/behaviour_log_model.dart';
import '../../data/models/behaviour_metric_model.dart';
import '../../data/models/student_model.dart';
import '../../data/repositories/student_repository_impl.dart';
import '../../domain/repositories/student_repository.dart';

final studentRemoteDataSourceProvider = Provider<StudentRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return StudentRemoteDataSource(apiClient);
});

final studentRepositoryProvider = Provider<StudentRepository>((ref) {
  final remoteDS = ref.watch(studentRemoteDataSourceProvider);
  return StudentRepositoryImpl(remoteDS);
});

class StudentListNotifier extends StateNotifier<List<Student>> {
  final StudentRepository _repository;
  final String _classId;

  StudentListNotifier(this._repository, this._classId) : super([]) {
    loadStudents();
  }

  Future<void> loadStudents() async {
    final result = await _repository.getStudents(_classId);
    result.fold(
      (failure) => {},
      (students) => state = students,
    );
  }
}

final studentListProvider = StateNotifierProvider.family<StudentListNotifier, List<Student>, String>((ref, classId) {
  final repo = ref.watch(studentRepositoryProvider);
  return StudentListNotifier(repo, classId);
});

final studentByIdProvider = FutureProvider.family<Student?, String>((ref, studentId) async {
  final repo = ref.watch(studentRepositoryProvider);
  final result = await repo.getStudentById(studentId);
  return result.fold(
    (failure) => throw failure,
    (student) => student,
  );
});

class StudentMarksHistoryNotifier extends StateNotifier<List<dynamic>> {
  final StudentRepository _repository;
  final String _studentId;

  StudentMarksHistoryNotifier(this._repository, this._studentId) : super([]) {
    loadMarks();
  }

  Future<void> loadMarks() async {
    final result = await _repository.getMarksHistory(_studentId);
    result.fold(
      (failure) => {},
      (history) => state = history,
    );
  }

  void addMarkRecord({
    required String title,
    required String subject,
    required double score,
    required double maxMarks,
  }) {
    final newRecord = {
      'date': DateTime.now(),
      'title': title,
      'subject': subject,
      'score': score,
      'maxMarks': maxMarks,
      'percentage': (score / maxMarks) * 100.0,
    };
    state = [newRecord, ...state];
  }
}

final studentMarksHistoryProvider = StateNotifierProvider.family<StudentMarksHistoryNotifier, List<dynamic>, String>((ref, studentId) {
  final repo = ref.watch(studentRepositoryProvider);
  return StudentMarksHistoryNotifier(repo, studentId);
});

final studentAttendanceHistoryProvider = FutureProvider.family<List<dynamic>, String>((ref, studentId) async {
  final repo = ref.watch(studentRepositoryProvider);
  final result = await repo.getAttendanceHistory(studentId);
  return result.fold(
    (failure) => throw failure,
    (history) => history,
  );
});

class StudentBehaviourNotifier extends StateNotifier<List<BehaviourLog>> {
  final StudentRepository _repository;
  final String _studentId;
  final Ref _ref;

  StudentBehaviourNotifier(this._repository, this._studentId, this._ref) : super([]) {
    loadLogs();
  }

  Future<void> loadLogs() async {
    final result = await _repository.getBehaviourLogs(_studentId);
    result.fold(
      (failure) => {},
      (logs) => state = logs,
    );
  }

  Future<void> addLog(String preset, String kind, int metricId) async {
    final result = await _repository.logBehaviour(_studentId, metricId);
    result.fold(
      (failure) => {},
      (success) async {
        if (success) {
          await loadLogs();
          // Refresh student detail
          _ref.invalidate(studentByIdProvider(_studentId));
        }
      },
    );
  }
}

final studentBehaviourProvider = StateNotifierProvider.family<StudentBehaviourNotifier, List<BehaviourLog>, String>((ref, studentId) {
  final repo = ref.watch(studentRepositoryProvider);
  return StudentBehaviourNotifier(repo, studentId, ref);
});

final behaviourMetricsProvider = FutureProvider<List<BehaviourMetric>>((ref) async {
  final repo = ref.watch(studentRepositoryProvider);
  final result = await repo.getBehaviourMetrics();
  return result.fold(
    (failure) => throw failure,
    (metrics) => metrics,
  );
});
