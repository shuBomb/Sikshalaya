import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../../core/errors/failures.dart';
import '../../../../core/providers/core_providers.dart';
import '../../../../core/services/auth_session.dart';
import '../../../../core/services/shared_preferences_service.dart';
import '../../data/datasources/auth_remote_data_source.dart';
import '../../data/repositories/auth_repository_impl.dart';
import '../../domain/repositories/auth_repository.dart';
import 'package:dartz/dartz.dart';
import '../../../../core/services/fcm_service.dart';
import '../../../classes/presentation/providers/classes_providers.dart';
import '../../../home/presentation/providers/home_providers.dart';
import '../../../insights/presentation/providers/insights_providers.dart';
import '../../../profile/presentation/providers/profile_providers.dart';
import '../../../notifications/presentation/providers/notifications_providers.dart';

final authRemoteDataSourceProvider = Provider<AuthRemoteDataSource>((ref) {
  final apiClient = ref.watch(apiClientProvider);
  return AuthRemoteDataSource(apiClient);
});

final authRepositoryProvider = Provider<AuthRepository>((ref) {
  final remoteDS = ref.watch(authRemoteDataSourceProvider);
  final sharedPrefs = ref.watch(sharedPreferencesServiceProvider);
  return AuthRepositoryImpl(remoteDS, sharedPrefs);
});


class AuthSessionNotifier extends StateNotifier<AuthenticationSession> {
  final AuthRepository _repository;
  final SharedPreferencesService _sharedPrefs;
  final Ref _ref;

  AuthSessionNotifier(this._repository, this._sharedPrefs, this._ref) : super(const AuthenticationSession()) {
    _initSession();
  }

  void _initSession() {
    state = AuthenticationSession.fromSharedPreferences(_sharedPrefs);
  }

  Future<Either<Failure, AuthenticationSession>> checkAuthentication() async {
    final token = _sharedPrefs.getToken();
    if (token != null && token.isNotEmpty) {
      final result = await _repository.getCurrentUser();
      return result.fold(
        (failure) async {
          await logout();
          return Left(failure);
        },
        (user) {
          state = AuthenticationSession.fromSharedPreferences(_sharedPrefs);
          return Right(state);
        },
      );
    }
    return const Left(ServerFailure('No active session found'));
  }

  Future<Either<Failure, AuthenticationSession>> login(String email, String password) async {
    final result = await _repository.login(email, password);
    return result.fold(
      (failure) => Left(failure),
      (user) {
        state = AuthenticationSession.fromSharedPreferences(_sharedPrefs);
        // Register device token with FCM and server on successful login
        _ref.read(fcmServiceProvider).initialize();
        return Right(state);
      },
    );
  }

  Future<Either<Failure, bool>> acceptNorms() async {
    final result = await _repository.acceptNorms();
    return result.fold(
      (failure) => Left(failure),
      (success) async {
        if (success) {
          final userResult = await _repository.getCurrentUser();
          return userResult.fold(
            (failure) => Left(failure),
            (user) {
              state = AuthenticationSession.fromSharedPreferences(_sharedPrefs);
              return const Right(true);
            },
          );
        }
        return const Right(false);
      },
    );
  }

  Future<void> logout() async {
    // Unregister token before logging out of the session
    await _ref.read(fcmServiceProvider).unregisterToken();
    await _repository.logout();
    state = AuthenticationSession.empty;

    // Invalidate cached providers to prevent showing stale data on next login
    _ref.invalidate(classListProvider);
    _ref.invalidate(pendingTasksProvider);
    _ref.invalidate(studentOverviewProvider);
    _ref.invalidate(teacherPerformanceSummaryProvider);
    _ref.invalidate(notificationsProvider);
    _ref.invalidate(teacherUnreadCountProvider);
  }
}

final authSessionProvider = StateNotifierProvider<AuthSessionNotifier, AuthenticationSession>((ref) {
  final repo = ref.watch(authRepositoryProvider);
  final sharedPrefs = ref.watch(sharedPreferencesServiceProvider);
  return AuthSessionNotifier(repo, sharedPrefs, ref);
});

// Expose currentUserProvider to point to the authentication session state so we don't break existing UI files
final currentUserProvider = Provider<AuthenticationSession>((ref) {
  return ref.watch(authSessionProvider);
});
