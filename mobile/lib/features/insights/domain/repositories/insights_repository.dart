import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../data/models/student_overview_entry_model.dart';

abstract class InsightsRepository {
  Future<Either<Failure, Map<String, List<StudentOverviewEntry>>>> getOverview();
}
