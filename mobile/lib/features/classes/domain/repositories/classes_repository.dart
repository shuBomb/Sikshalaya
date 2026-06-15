import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../data/models/chapter_model.dart';
import '../../data/models/class_info_model.dart';

abstract class ClassesRepository {
  Future<Either<Failure, List<ClassInfo>>> getClasses();
  Future<Either<Failure, ClassInfo?>> getClassById(String classId);
  Future<Either<Failure, List<Chapter>>> getChapters(String classId);
}
