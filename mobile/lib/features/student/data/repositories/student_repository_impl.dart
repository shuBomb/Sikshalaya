import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_client.dart';
import '../../domain/repositories/student_repository.dart';
import '../datasources/student_remote_data_source.dart';
import '../models/behaviour_log_model.dart';
import '../models/behaviour_metric_model.dart';
import '../models/student_model.dart';

class StudentRepositoryImpl implements StudentRepository {
  final StudentRemoteDataSource _remoteDataSource;

  StudentRepositoryImpl(this._remoteDataSource);

  @override
  Future<Either<Failure, List<Student>>> getStudents(String classId) async {
    try {
      final students = await _remoteDataSource.getStudents(classId);
      return Right(students);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, Student>> getStudentById(String studentId) async {
    try {
      final student = await _remoteDataSource.getStudentById(studentId);
      return Right(student);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, List<BehaviourLog>>> getBehaviourLogs(
      String studentId) async {
    try {
      final logs = await _remoteDataSource.getBehaviourLogs(studentId);
      return Right(logs);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, bool>> logBehaviour(
      String studentId, int metricId) async {
    try {
      final success = await _remoteDataSource.logBehaviour(studentId, metricId);
      return Right(success);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, List<BehaviourMetric>>> getBehaviourMetrics() async {
    try {
      final metrics = await _remoteDataSource.getBehaviourMetrics();
      return Right(metrics);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, List<dynamic>>> getMarksHistory(
      String studentId) async {
    try {
      final history = await _remoteDataSource.getMarksHistory(studentId);
      return Right(history);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, List<dynamic>>> getAttendanceHistory(
      String studentId) async {
    try {
      final history = await _remoteDataSource.getAttendanceHistory(studentId);
      return Right(history);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }
}
