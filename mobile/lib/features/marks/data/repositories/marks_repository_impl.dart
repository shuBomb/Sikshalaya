import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_client.dart';
import '../../domain/repositories/marks_repository.dart';
import '../datasources/marks_remote_data_source.dart';
import '../models/assessment_model.dart';
import '../models/assessment_type_model.dart';

class MarksRepositoryImpl implements MarksRepository {
  final MarksRemoteDataSource _remoteDataSource;

  MarksRepositoryImpl(this._remoteDataSource);

  @override
  Future<Either<Failure, List<AssessmentType>>> getAssessmentTypes() async {
    try {
      final types = await _remoteDataSource.getAssessmentTypes();
      return Right(types);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, Assessment?>> createAssessment({
    required String classId,
    required String type,
    required String subjectId,
    String? chapterId,
    int? maxMarks,
  }) async {
    try {
      final assessment = await _remoteDataSource.createAssessment(
        classId: classId,
        type: type,
        subjectId: subjectId,
        chapterId: chapterId,
        maxMarks: maxMarks,
      );
      return Right(assessment);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, Assessment?>> getAssessment(String assessmentId) async {
    try {
      final assessment = await _remoteDataSource.getAssessment(assessmentId);
      return Right(assessment);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, bool>> saveMark(
    String assessmentId,
    String studentId,
    double marks,
    bool absent, {
    double? writtenMarks,
    double? oralMarks,
  }) async {
    try {
      final success = await _remoteDataSource.saveMark(
        assessmentId,
        studentId,
        marks,
        absent,
        writtenMarks: writtenMarks,
        oralMarks: oralMarks,
      );
      return Right(success);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, bool>> submitAssessment(String assessmentId) async {
    try {
      final success = await _remoteDataSource.submitAssessment(assessmentId);
      return Right(success);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }
}
