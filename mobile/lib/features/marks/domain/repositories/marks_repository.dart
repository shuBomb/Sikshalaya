import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../data/models/assessment_model.dart';
import '../../data/models/assessment_type_model.dart';

abstract class MarksRepository {
  Future<Either<Failure, List<AssessmentType>>> getAssessmentTypes();
  Future<Either<Failure, Assessment?>> createAssessment({
    required String classId,
    required String type,
    required String subjectId,
    String? chapterId,
    int? maxMarks,
  });
  Future<Either<Failure, Assessment?>> getAssessment(String assessmentId);
  Future<Either<Failure, bool>> saveMark(
    String assessmentId,
    String studentId,
    double marks,
    bool absent, {
    double? writtenMarks,
    double? oralMarks,
  });
  Future<Either<Failure, bool>> submitAssessment(String assessmentId);
}
