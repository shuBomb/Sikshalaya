import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';

abstract class AttendanceRepository {
  Future<Either<Failure, List<dynamic>>> getAttendance(String classId, {String? date});
  Future<Either<Failure, bool>> saveAttendance(String classId, String date, List<Map<String, dynamic>> records);
}
