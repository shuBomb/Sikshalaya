import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../domain/repositories/notifications_repository.dart';
import '../datasources/notifications_remote_data_source.dart';
import '../models/app_notification_model.dart';

class NotificationsRepositoryImpl implements NotificationsRepository {
  final NotificationsRemoteDataSource _remoteDataSource;
  NotificationsRepositoryImpl(this._remoteDataSource);

  @override
  Future<Either<Failure, List<AppNotification>>> getNotifications() async {
    try {
      final list = await _remoteDataSource.getNotifications();
      final notifs = list.map((e) => AppNotification.fromJson(e as Map<String, dynamic>)).toList();
      return Right(notifs);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, List<SchoolNotice>>> getNotices() async {
    try {
      final list = await _remoteDataSource.getNotices();
      final notices = list.map((e) => SchoolNotice.fromJson(e as Map<String, dynamic>)).toList();
      return Right(notices);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }
}
