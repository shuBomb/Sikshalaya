import 'dart:convert';
import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/services/shared_preferences_service.dart';
import '../../domain/repositories/auth_repository.dart';
import '../datasources/auth_remote_data_source.dart';
import '../models/teacher_user_model.dart';

class AuthRepositoryImpl implements AuthRepository {
  final AuthRemoteDataSource _remoteDataSource;
  final SharedPreferencesService _sharedPrefs;

  AuthRepositoryImpl(this._remoteDataSource, this._sharedPrefs);

  @override
  Future<Either<Failure, TeacherUser>> login(String email, String password) async {
    try {
      final data = await _remoteDataSource.login(email, password);
      if (data['success'] == true && data['token'] != null && data['user'] != null) {
        final token = data['token'] as String;
        final userJson = data['user'] as Map<String, dynamic>;
        final user = TeacherUser.fromJson(userJson);

        await _sharedPrefs.saveAuthData(
          token: token,
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          branch: user.branch,
          principalName: user.principalName,
          principalEmail: user.principalEmail,
          superAdminName: user.superAdminName,
          superAdminEmail: user.superAdminEmail,
          greenThreshold: user.greenThreshold,
          yellowThreshold: user.yellowThreshold,
          teacherNorms: user.teacherNorms,
          teacherNormsVersion: user.teacherNormsVersion,
          requiresNormsAcceptance: user.requiresNormsAcceptance,
        );

        return Right(user);
      }
      return const Left(ServerFailure('Invalid credentials or response format'));
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, TeacherUser>> getCurrentUser() async {
    try {
      final user = await _remoteDataSource.getCurrentUser();
      // Update local storage values with fresh user info
      final token = _sharedPrefs.getToken();
      if (token != null) {
        await _sharedPrefs.saveAuthData(
          token: token,
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          branch: user.branch,
          principalName: user.principalName,
          principalEmail: user.principalEmail,
          superAdminName: user.superAdminName,
          superAdminEmail: user.superAdminEmail,
          greenThreshold: user.greenThreshold,
          yellowThreshold: user.yellowThreshold,
          teacherNorms: user.teacherNorms,
          teacherNormsVersion: user.teacherNormsVersion,
          requiresNormsAcceptance: user.requiresNormsAcceptance,
        );
      }
      return Right(user);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, void>> logout() async {
    try {
      await _remoteDataSource.logout();
    } catch (_) {
      // Ignore network failures on logout so the user is still logged out locally
    } finally {
      await _sharedPrefs.clearAuthData();
    }
    return const Right(null);
  }

  @override
  Future<Either<Failure, bool>> acceptNorms() async {
    try {
      final success = await _remoteDataSource.acceptNorms();
      return Right(success);
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, Map<String, dynamic>>> sendParentOtp(String phone) async {
    try {
      final data = await _remoteDataSource.sendParentOtp(phone);
      if (data['success'] == true) {
        return Right(data);
      }
      return Left(ServerFailure(data['message']?.toString() ?? 'Failed to send OTP'));
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, Map<String, dynamic>>> verifyParentOtp(String phone, String otp) async {
    try {
      final data = await _remoteDataSource.verifyParentOtp(phone, otp);
      if (data['success'] == true && data['token'] != null) {
        final token = data['token'] as String;
        final selectedChildId = data['selectedChildId'] as int?;
        final dataJson = jsonEncode(data);

        await _sharedPrefs.saveParentSession(token, dataJson, selectedChildId);
        return Right(data);
      }
      return Left(ServerFailure(data['message']?.toString() ?? 'Invalid verification code'));
    } on ApiException catch (e) {
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, Map<String, dynamic>>> getCurrentParent() async {
    try {
      final data = await _remoteDataSource.getCurrentParent();
      if (data['success'] == true) {
        final token = _sharedPrefs.getParentToken() ?? '';
        final selectedChildId = data['selectedChildId'] as int?;
        final dataJson = jsonEncode(data);

        await _sharedPrefs.saveParentSession(token, dataJson, selectedChildId);
        return Right(data);
      }
      return Left(ServerFailure(data['message']?.toString() ?? 'Failed to get parent profile'));
    } on ApiException catch (e) {
      if (e.statusCode == 401) {
        await _sharedPrefs.clearParentSession();
        return const Left(ServerFailure('Session expired. Please login again.'));
      }
      return Left(ServerFailure(e.message));
    } catch (e) {
      return Left(ServerFailure(e.toString()));
    }
  }

  @override
  Future<Either<Failure, void>> parentLogout() async {
    try {
      await _remoteDataSource.parentLogout();
    } catch (_) {
      // Ignore network errors on logout so the user is still logged out locally
    } finally {
      await _sharedPrefs.clearParentSession();
    }
    return const Right(null);
  }
}
