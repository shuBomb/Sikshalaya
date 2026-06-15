import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../data/models/app_notification_model.dart';

abstract class NotificationsRepository {
  Future<Either<Failure, List<AppNotification>>> getNotifications();
  Future<Either<Failure, List<SchoolNotice>>> getNotices();
}
