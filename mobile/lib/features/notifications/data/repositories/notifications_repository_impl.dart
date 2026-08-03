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
      final notifs = list.map((e) {
        final map = Map<String, dynamic>.from(e as Map);
        map['type'] = 'notification';
        map['sourceTable'] = 'notifications';
        map['sourceRole'] = 'teacher';
        return AppNotification.fromJson(map);
      }).toList();
      return Right(notifs);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, List<SchoolNotice>>> getNotices() async {
    try {
      final list = await _remoteDataSource.getNotices();
      final notices = list.map((e) {
        final map = Map<String, dynamic>.from(e as Map);
        map['type'] = 'notice';
        map['sourceTable'] = 'notices';
        map['sourceRole'] = 'teacher';
        return SchoolNotice.fromJson(map);
      }).toList();
      return Right(notices);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, void>> markNotificationAsRead(String id) async {
    try {
      await _remoteDataSource.markNotificationAsRead(id);
      return const Right(null);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, void>> markAllNotificationsAsRead() async {
    try {
      await _remoteDataSource.markAllNotificationsAsRead();
      return const Right(null);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, void>> markNoticeAsRead(String id) async {
    try {
      await _remoteDataSource.markNoticeAsRead(id);
      return const Right(null);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, void>> markAllNoticesAsRead() async {
    try {
      await _remoteDataSource.markAllNoticesAsRead();
      return const Right(null);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, int>> getUnreadNotificationsCount() async {
    try {
      final count = await _remoteDataSource.getUnreadNotificationsCount();
      return Right(count);
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }
}
