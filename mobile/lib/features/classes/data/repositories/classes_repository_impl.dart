import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_client.dart';
import '../../domain/repositories/classes_repository.dart';
import '../datasources/classes_remote_data_source.dart';
import '../models/chapter_model.dart';
import '../models/class_info_model.dart';

class ClassesRepositoryImpl implements ClassesRepository {
  final ClassesRemoteDataSource _remoteDataSource;

  ClassesRepositoryImpl(this._remoteDataSource);

  @override
  Future<Either<Failure, List<ClassInfo>>> getClasses() async {
    try {
      final classes = await _remoteDataSource.getClasses();
      return Right(classes);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, ClassInfo?>> getClassById(String classId) async {
    try {
      final classInfo = await _remoteDataSource.getClassById(classId);
      return Right(classInfo);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, List<Chapter>>> getChapters(String classId) async {
    try {
      final chapters = await _remoteDataSource.getChapters(classId);
      return Right(chapters);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }
}
