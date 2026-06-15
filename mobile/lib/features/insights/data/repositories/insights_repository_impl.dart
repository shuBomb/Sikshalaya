import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../domain/repositories/insights_repository.dart';
import '../datasources/insights_remote_data_source.dart';
import '../models/student_overview_entry_model.dart';

class InsightsRepositoryImpl implements InsightsRepository {
  final InsightsRemoteDataSource _remoteDataSource;
  InsightsRepositoryImpl(this._remoteDataSource);

  @override
  Future<Either<Failure, Map<String, List<StudentOverviewEntry>>>> getOverview() async {
    try {
      final rawData = await _remoteDataSource.getOverview();
      
      final greenList = (rawData['green'] as List? ?? [])
          .map((e) => StudentOverviewEntry.fromJson(e as Map<String, dynamic>, 'green'))
          .toList();
          
      final yellowList = (rawData['yellow'] as List? ?? [])
          .map((e) => StudentOverviewEntry.fromJson(e as Map<String, dynamic>, 'yellow'))
          .toList();
          
      final redList = (rawData['red'] as List? ?? [])
          .map((e) => StudentOverviewEntry.fromJson(e as Map<String, dynamic>, 'red'))
          .toList();

      final Map<String, List<StudentOverviewEntry>> result = {
        'green': greenList,
        'yellow': yellowList,
        'red': redList,
      };

      return Right(result);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }
}
