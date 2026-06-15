import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../domain/repositories/home_repository.dart';
import '../datasources/home_remote_data_source.dart';
import '../models/pending_task_model.dart';

class HomeRepositoryImpl implements HomeRepository {
  final HomeRemoteDataSource _remoteDataSource;
  HomeRepositoryImpl(this._remoteDataSource);

  @override
  Future<Either<Failure, List<PendingTask>>> getPendingTasks() async {
    try {
      final rawList = await _remoteDataSource.getPendingTasks();
      final tasks = rawList.map((e) => PendingTask.fromJson(e as Map<String, dynamic>)).toList();
      return Right(tasks);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }
}
