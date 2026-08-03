import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:dartz/dartz.dart';
import '../../../../core/errors/failures.dart';
import '../../../../core/providers/core_providers.dart';
import '../../../../core/services/shared_preferences_service.dart';
import '../../../../core/services/fcm_service.dart';
import '../../data/models/child_model.dart';
import '../../data/models/parent_user_model.dart';
import 'auth_providers.dart';
import '../../../parent/presentation/providers/parent_providers.dart';

class ParentSessionState {
  final bool isLoading;
  final String? token;
  final ParentUserModel? parentUser;
  final List<ChildModel> children;
  final int? selectedChildId;
  final String? errorMessage;

  const ParentSessionState({
    this.isLoading = false,
    this.token,
    this.parentUser,
    this.children = const [],
    this.selectedChildId,
    this.errorMessage,
  });

  ParentSessionState copyWith({
    bool? isLoading,
    String? token,
    ParentUserModel? parentUser,
    List<ChildModel>? children,
    int? selectedChildId,
    String? errorMessage,
  }) {
    return ParentSessionState(
      isLoading: isLoading ?? this.isLoading,
      token: token ?? this.token,
      parentUser: parentUser ?? this.parentUser,
      children: children ?? this.children,
      selectedChildId: selectedChildId ?? this.selectedChildId,
      errorMessage: errorMessage ?? this.errorMessage,
    );
  }

  factory ParentSessionState.fromSharedPreferences(SharedPreferencesService prefs) {
    final token = prefs.getParentToken();
    final dataStr = prefs.getParentData();
    if (token == null || dataStr == null) {
      return const ParentSessionState();
    }

    try {
      final data = jsonDecode(dataStr) as Map<String, dynamic>;
      final userJson = data['user'] as Map<String, dynamic>?;
      final parentUser = userJson != null ? ParentUserModel.fromJson(userJson) : null;
      final childrenList = (data['children'] as List? ?? [])
          .map((c) => ChildModel.fromJson(c as Map<String, dynamic>))
          .toList();
      int? selectedChildId = data['selectedChildId'] as int? ?? prefs.getParentSelectedChildId();
      final hasSelectedChild = childrenList.any((c) => c.id == selectedChildId);
      if (!hasSelectedChild) {
        selectedChildId = childrenList.isNotEmpty ? childrenList.first.id : null;
      }

      return ParentSessionState(
        token: token,
        parentUser: parentUser,
        children: childrenList,
        selectedChildId: selectedChildId,
      );
    } catch (_) {
      return const ParentSessionState();
    }
  }

  bool get isAuthenticated => token != null && parentUser != null;
}

class ParentAuthSessionNotifier extends StateNotifier<ParentSessionState> {
  final Ref _ref;
  final SharedPreferencesService _sharedPrefs;

  ParentAuthSessionNotifier(this._ref, this._sharedPrefs) : super(const ParentSessionState()) {
    _initSession();
  }

  void _initSession() {
    state = ParentSessionState.fromSharedPreferences(_sharedPrefs);
  }

  void updateUser(ParentUserModel user) {
    state = state.copyWith(parentUser: user);
    _syncCache();
  }

  void updateSessionData(Map<String, dynamic> data) {
    if (state.token == null) return;

    final userJson = data['user'] as Map<String, dynamic>?;
    final parentUser = userJson != null ? ParentUserModel.fromJson(userJson) : null;
    final childrenList = (data['children'] as List? ?? [])
        .map((c) => ChildModel.fromJson(c as Map<String, dynamic>))
        .toList();
    
    int? selectedChildId = data['selectedChildId'] as int? ?? _sharedPrefs.getParentSelectedChildId();
    final hasSelectedChild = childrenList.any((c) => c.id == selectedChildId);
    if (!hasSelectedChild) {
      selectedChildId = childrenList.isNotEmpty ? childrenList.first.id : null;
    }

    state = state.copyWith(
      parentUser: parentUser,
      children: childrenList,
      selectedChildId: selectedChildId,
    );
    _syncCache();
  }

  void _syncCache() {
    if (state.token != null) {
      final cacheData = {
        'user': state.parentUser?.toJson(),
        'children': state.children.map((c) => c.toJson()).toList(),
        'selectedChildId': state.selectedChildId,
        'hasChildren': state.children.isNotEmpty,
      };
      _sharedPrefs.saveParentSession(state.token!, jsonEncode(cacheData), state.selectedChildId);
    }
  }

  Future<Either<Failure, Map<String, dynamic>>> sendOtp(String phone) async {
    state = state.copyWith(isLoading: true, errorMessage: null);
    final repo = _ref.read(authRepositoryProvider);
    final result = await repo.sendParentOtp(phone);
    return result.fold(
      (failure) {
        state = state.copyWith(isLoading: false, errorMessage: failure.message);
        return Left(failure);
      },
      (data) {
        state = state.copyWith(isLoading: false);
        return Right(data);
      },
    );
  }

  Future<Either<Failure, ParentSessionState>> verifyOtp(String phone, String otp) async {
    state = state.copyWith(isLoading: true, errorMessage: null);
    final repo = _ref.read(authRepositoryProvider);
    final result = await repo.verifyParentOtp(phone, otp);

    return result.fold(
      (failure) {
        state = state.copyWith(isLoading: false, errorMessage: failure.message);
        return Left(failure);
      },
      (data) {
        final token = data['token'] as String;
        final userJson = data['user'] as Map<String, dynamic>?;
        final parentUser = userJson != null ? ParentUserModel.fromJson(userJson) : null;
        final childrenList = (data['children'] as List? ?? [])
            .map((c) => ChildModel.fromJson(c as Map<String, dynamic>))
            .toList();
        int? selectedChildId = data['selectedChildId'] as int?;
        final hasSelectedChild = childrenList.any((c) => c.id == selectedChildId);
        if (!hasSelectedChild) {
          selectedChildId = childrenList.isNotEmpty ? childrenList.first.id : null;
        }

        state = ParentSessionState(
          token: token,
          parentUser: parentUser,
          children: childrenList,
          selectedChildId: selectedChildId,
          isLoading: false,
        );

        // Register device token with FCM and server on successful login
        _ref.read(fcmServiceProvider).initialize();

        return Right(state);
      },
    );
  }

  Future<void> logout() async {
    state = state.copyWith(isLoading: true);
    try {
      await _ref.read(fcmServiceProvider).unregisterToken();
      final repo = _ref.read(authRepositoryProvider);
      await repo.parentLogout();
    } catch (_) {
      // Ignore network errors on logout so the user is still logged out locally
    } finally {
      await _sharedPrefs.clearParentSession();
      state = const ParentSessionState();

      // Invalidate cached parent-specific providers to prevent leak
      _ref.invalidate(parentNotificationsProvider);
      _ref.invalidate(parentUnreadNotificationsCountProvider);
    }
  }
}


final parentAuthSessionProvider = StateNotifierProvider<ParentAuthSessionNotifier, ParentSessionState>((ref) {
  final sharedPrefs = ref.watch(sharedPreferencesServiceProvider);
  return ParentAuthSessionNotifier(ref, sharedPrefs);
});

final refreshSessionProvider = FutureProvider.autoDispose<ParentUserModel>((ref) async {
  final repo = ref.watch(authRepositoryProvider);
  final result = await repo.getCurrentParent();

  return result.fold(
    (failure) {
      if (failure.message.contains('Session expired') || failure.message.contains('401') || failure.message.contains('Unauthorized')) {
        ref.read(parentAuthSessionProvider.notifier).logout();
      }
      throw Exception(failure.message);
    },
    (data) {
      ref.read(parentAuthSessionProvider.notifier).updateSessionData(data);
      final userJson = data['user'] as Map<String, dynamic>?;
      if (userJson != null) {
        return ParentUserModel.fromJson(userJson);
      }
      throw Exception('Parent user data missing in response');
    },
  );
});
