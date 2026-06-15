import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:SIKSHALAYA/core/providers/core_providers.dart';
import 'package:SIKSHALAYA/features/student/data/models/student_model.dart';
import 'package:SIKSHALAYA/features/student/presentation/providers/student_providers.dart';
import 'package:SIKSHALAYA/features/student/domain/repositories/student_repository.dart';
import '../../data/datasources/attendance_remote_data_source.dart';
import '../../data/repositories/attendance_repository_impl.dart';
import '../../domain/repositories/attendance_repository.dart';

final attendanceRemoteDataSourceProvider =
    Provider<AttendanceRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return AttendanceRemoteDataSource(apiClient);
});

final attendanceRepositoryProvider = Provider<AttendanceRepository>((ref) {
  final remoteDS = ref.watch(attendanceRemoteDataSourceProvider);
  return AttendanceRepositoryImpl(remoteDS);
});

class AttendanceState {
  final List<Student> students;
  final Map<String, String>
      attendance; // studentId -> status ('present', 'absent', 'late')
  final bool loading;
  final bool submitting;
  final bool alreadySaved;
  final String successMsg;
  final String errorMsg;
  final bool hasChanges;
  final DateTime selectedDate;
  final DateTime? lastSync;

  AttendanceState({
    this.students = const [],
    this.attendance = const {},
    this.loading = true,
    this.submitting = false,
    this.alreadySaved = false,
    this.successMsg = '',
    this.errorMsg = '',
    this.hasChanges = false,
    required this.selectedDate,
    this.lastSync,
  });

  AttendanceState copyWith({
    List<Student>? students,
    Map<String, String>? attendance,
    bool? loading,
    bool? submitting,
    bool? alreadySaved,
    String? successMsg,
    String? errorMsg,
    bool? hasChanges,
    DateTime? selectedDate,
    DateTime? lastSync,
  }) {
    return AttendanceState(
      students: students ?? this.students,
      attendance: attendance ?? this.attendance,
      loading: loading ?? this.loading,
      submitting: submitting ?? this.submitting,
      alreadySaved: alreadySaved ?? this.alreadySaved,
      successMsg: successMsg ?? this.successMsg,
      errorMsg: errorMsg ?? this.errorMsg,
      hasChanges: hasChanges ?? this.hasChanges,
      selectedDate: selectedDate ?? this.selectedDate,
      lastSync: lastSync ?? this.lastSync,
    );
  }
}

class AttendanceNotifier extends StateNotifier<AttendanceState> {
  final AttendanceRepository _attendanceRepository;
  final StudentRepository _studentRepository;
  final String _classId;

  AttendanceNotifier(
    this._attendanceRepository,
    this._studentRepository,
    this._classId,
  ) : super(AttendanceState(selectedDate: DateTime.now())) {
    loadAll();
  }

  String get _dateStr {
    final d = state.selectedDate;
    return '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
  }

  Future<void> silentRefresh() async {
    final result =
        await _attendanceRepository.getAttendance(_classId, date: _dateStr);
    result.fold(
      (failure) => {},
      (attendanceList) {
        if (attendanceList.isNotEmpty) {
          final records = attendanceList.first['records'] as List? ?? [];
          const statusMap = {'P': 'present', 'A': 'absent', 'L': 'late'};
          final updated = Map<String, String>.from(state.attendance);
          for (final rec in records) {
            final sid = rec['studentId']?.toString();
            final raw = rec['status']?.toString() ?? 'present';
            if (sid != null) updated[sid] = statusMap[raw] ?? raw;
          }
          // Fill any students not in the attendance record with 'present'
          for (final s in state.students) {
            updated.putIfAbsent(s.id, () => 'present');
          }
          state = state.copyWith(
            attendance: updated,
            alreadySaved: records.isNotEmpty,
            lastSync: DateTime.now(),
          );
        }
      },
    );
  }

  Future<void> loadAll() async {
    state = state.copyWith(loading: true, successMsg: '', errorMsg: '');

    final studentsResult = await _studentRepository.getStudents(_classId);
    final attendanceResult =
        await _attendanceRepository.getAttendance(_classId, date: _dateStr);

    studentsResult.fold(
      (failure) {
        state = state.copyWith(
          loading: false,
          errorMsg: 'Could not load students: ${failure.message}',
        );
      },
      (students) {
        attendanceResult.fold(
          (failure) {
            state = state.copyWith(
              loading: false,
              errorMsg: 'Could not load attendance: ${failure.message}',
            );
          },
          (attendanceList) {
            final map = <String, String>{};
            for (final s in students) {
              map[s.id] = 'present';
            }

            bool savedInDb = false;
            if (attendanceList.isNotEmpty) {
              final records = attendanceList.first['records'] as List? ?? [];
              const statusMap = {'P': 'present', 'A': 'absent', 'L': 'late'};
              for (final rec in records) {
                final sid = rec['studentId']?.toString();
                final raw = rec['status']?.toString() ?? 'present';
                if (sid != null && map.containsKey(sid)) {
                  map[sid] = statusMap[raw] ?? raw;
                }
              }
              savedInDb = records.isNotEmpty;
            }

            state = state.copyWith(
              students: students,
              attendance: map,
              alreadySaved: savedInDb,
              hasChanges: false,
              loading: false,
            );
          },
        );
      },
    );
  }

  void toggle(String studentId) {
    final cur = state.attendance[studentId] ?? 'present';
    final updated = Map<String, String>.from(state.attendance);
    updated[studentId] = cur == 'present'
        ? 'absent'
        : cur == 'absent'
            ? 'late'
            : 'present';
    state = state.copyWith(
      attendance: updated,
      hasChanges: true,
      successMsg: '',
    );
  }

  Future<bool> submit() async {
    if (state.students.isEmpty) return false;
    state = state.copyWith(submitting: true, errorMsg: '', successMsg: '');

    final records = state.attendance.entries
        .map((e) => <String, dynamic>{'studentId': e.key, 'status': e.value})
        .toList();

    final result =
        await _attendanceRepository.saveAttendance(_classId, _dateStr, records);
    return result.fold(
      (failure) {
        state = state.copyWith(
          submitting: false,
          errorMsg: 'Save failed: ${failure.message}',
        );
        return false;
      },
      (success) {
        if (success) {
          state = state.copyWith(
            submitting: false,
            alreadySaved: true,
            hasChanges: false,
            successMsg: 'Attendance saved!',
            errorMsg: '',
          );
          return true;
        } else {
          state = state.copyWith(
            submitting: false,
            errorMsg: 'Save failed. Please try again.',
          );
          return false;
        }
      },
    );
  }

  void changeDate(DateTime date) {
    state = state.copyWith(
      selectedDate: date,
      hasChanges: false,
      successMsg: '',
      errorMsg: '',
    );
    loadAll();
  }
}

final attendanceStateProvider =
    StateNotifierProvider.family<AttendanceNotifier, AttendanceState, String>(
        (ref, classId) {
  final attendanceRepo = ref.watch(attendanceRepositoryProvider);
  final studentRepo = ref.watch(studentRepositoryProvider);
  return AttendanceNotifier(attendanceRepo, studentRepo, classId);
});
