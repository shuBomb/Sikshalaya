import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../domain/repositories/profile_repository.dart';
import '../datasources/profile_remote_data_source.dart';

class ProfileRepositoryImpl implements ProfileRepository {
  final ProfileRemoteDataSource _remoteDataSource;
  ProfileRepositoryImpl(this._remoteDataSource);

  @override
  Future<Either<Failure, Map<String, dynamic>?>> getPerformanceSummary() async {
    try {
      final summary = await _remoteDataSource.getPerformanceSummary();
      return Right(summary);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, bool>> requestAccountDeletion() async {
    try {
      final success = await _remoteDataSource.requestAccountDeletion();
      return Right(success);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }
}

