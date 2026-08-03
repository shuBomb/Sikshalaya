import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../data/models/app_notification_model.dart';

abstract class NotificationsRepository {
  Future<Either<Failure, List<AppNotification>>> getNotifications();
  Future<Either<Failure, List<SchoolNotice>>> getNotices();
  Future<Either<Failure, void>> markNotificationAsRead(String id);
  Future<Either<Failure, void>> markAllNotificationsAsRead();
  Future<Either<Failure, void>> markNoticeAsRead(String id);
  Future<Either<Failure, void>> markAllNoticesAsRead();
  Future<Either<Failure, int>> getUnreadNotificationsCount();
}
