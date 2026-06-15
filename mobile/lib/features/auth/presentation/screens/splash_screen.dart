import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/config/theme.dart';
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

    final result = await ref.read(authSessionProvider.notifier).checkAuthentication();
    if (!mounted) return;

    result.fold(
      (failure) {
        context.go('/login');
      },
      (session) {
        if (session.requiresNormsAcceptance) {
          context.go('/norms');
        } else {
          context.go('/home');
        }
      },
    );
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
