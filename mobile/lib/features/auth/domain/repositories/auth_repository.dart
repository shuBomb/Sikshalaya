import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../data/models/teacher_user_model.dart';

abstract class AuthRepository {
  Future<Either<Failure, TeacherUser>> login(String email, String password);
  Future<Either<Failure, TeacherUser>> getCurrentUser();
  Future<Either<Failure, void>> logout();
  Future<Either<Failure, bool>> acceptNorms();

  Future<Either<Failure, Map<String, dynamic>>> sendParentOtp(String phone);
  Future<Either<Failure, Map<String, dynamic>>> verifyParentOtp(String phone, String otp);
  Future<Either<Failure, Map<String, dynamic>>> getCurrentParent();
  Future<Either<Failure, void>> parentLogout();
}
