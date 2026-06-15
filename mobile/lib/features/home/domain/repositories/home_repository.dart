import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../data/models/pending_task_model.dart';

abstract class HomeRepository {
  Future<Either<Failure, List<PendingTask>>> getPendingTasks();
}
