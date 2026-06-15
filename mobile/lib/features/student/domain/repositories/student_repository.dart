import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../data/models/behaviour_log_model.dart';
import '../../data/models/behaviour_metric_model.dart';
import '../../data/models/student_model.dart';

abstract class StudentRepository {
  Future<Either<Failure, List<Student>>> getStudents(String classId);
  Future<Either<Failure, Student>> getStudentById(String studentId);
  Future<Either<Failure, List<BehaviourLog>>> getBehaviourLogs(
      String studentId);
  Future<Either<Failure, bool>> logBehaviour(String studentId, int metricId);
  Future<Either<Failure, List<BehaviourMetric>>> getBehaviourMetrics();
  Future<Either<Failure, List<dynamic>>> getMarksHistory(String studentId);
  Future<Either<Failure, List<dynamic>>> getAttendanceHistory(String studentId);
}
