import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/config/theme.dart';
import '../../../../core/providers/core_providers.dart';
import '../providers/auth_providers.dart';

class SplashScreen extends ConsumerStatefulWidget {
  const SplashScreen({super.key});

  @override
  ConsumerState<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends ConsumerState<SplashScreen> {
  @override
  void initState() {
    super.initState();
    _checkAuthentication();
  }

  Future<void> _checkAuthentication() async {
    // Wait for splash logo display
    await Future.delayed(const Duration(milliseconds: 1500));
    if (!mounted) return;

    final prefs = ref.read(sharedPreferencesServiceProvider);
    final loginType = prefs.getLoginType();

    if (loginType == 'parent') {
      final parentToken = prefs.getParentToken();
      if (parentToken != null && parentToken.isNotEmpty) {
        context.go('/parent/home');
        return;
      }
    } else if (loginType == 'teacher') {
      final teacherToken = prefs.getTeacherToken();
      if (teacherToken != null && teacherToken.isNotEmpty) {
        final requiresNorms = prefs.getRequiresNormsAcceptance() ?? false;
        if (requiresNorms) {
          context.go('/norms');
        } else {
          context.go('/home');
        }
        return;
      }
    }

    context.go('/login');
  }

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.school, size: 72, color: AppColors.blue),
            SizedBox(height: 16),
            Text('SIKSHALAYA', style: TextStyle(fontSize: 28, fontWeight: FontWeight.w700, color: AppColors.ink)),
            SizedBox(height: 8),
            Text('Teacher mobile app', style: TextStyle(fontSize: 16, color: AppColors.muted)),
          ],
        ),
      ),
    );
  }
}
