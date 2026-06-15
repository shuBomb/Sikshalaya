import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';

abstract class ProfileRepository {
  Future<Either<Failure, Map<String, dynamic>?>> getPerformanceSummary();
  Future<Either<Failure, bool>> requestAccountDeletion();
}

