import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sikshalaya/core/services/shared_preferences_service.dart';

GoRouter createTestRouter(SharedPreferencesService prefs) {
  return GoRouter(
    initialLocation: '/splash',
    redirect: (context, state) {
      final loginType = prefs.getLoginType();
      final location = state.location;
      
      // Allow splash, login, and verify-otp without authentication
      if (location.startsWith('/splash') || location.startsWith('/login') || location.startsWith('/verify-otp')) {
        if (location.startsWith('/login') || location.startsWith('/verify-otp')) {
          if (loginType == 'parent' && prefs.getParentToken() != null) {
            return '/parent/home';
          }
          if (loginType == 'teacher' && prefs.getTeacherToken() != null) {
            return '/home';
          }
        }
        return null;
      }
      
      // Route guards based on role
      if (loginType == 'parent') {
        final parentToken = prefs.getParentToken();
        if (parentToken == null || parentToken.isEmpty) {
          return '/login';
        }
        if (!location.startsWith('/parent')) {
          return '/parent/home';
        }
      } else if (loginType == 'teacher') {
        final teacherToken = prefs.getTeacherToken();
        if (teacherToken == null || teacherToken.isEmpty) {
          return '/login';
        }
        if (location.startsWith('/parent') || location.startsWith('/verify-otp')) {
          return '/home';
        }
      } else {
        return '/login';
      }
      
      return null;
    },
    routes: [
      GoRoute(path: '/splash', builder: (context, state) => const Text('Splash')),
      GoRoute(path: '/login', builder: (context, state) => const Text('Login')),
      GoRoute(path: '/verify-otp', builder: (context, state) => const Text('VerifyOtp')),
      GoRoute(path: '/parent/home', builder: (context, state) => const Text('ParentHome')),
      GoRoute(path: '/home', builder: (context, state) => const Text('TeacherHome')),
    ],
  );
}

void main() {
  testWidgets('Route guard redirects logged out user to login', (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});
    final sharedPrefs = await SharedPreferences.getInstance();
    final prefsService = SharedPreferencesService(sharedPrefs);
    final router = createTestRouter(prefsService);

    await tester.pumpWidget(MaterialApp.router(
      routerConfig: router,
    ));

    await tester.pumpAndSettle();
    expect(router.location, '/splash'); // initially allowed at splash

    // Try to navigate to home (teacher route)
    router.go('/home');
    await tester.pumpAndSettle();

    // Verify redirected to login because of no token
    expect(router.location, '/login');
  });

  testWidgets('Route guard redirects parent to parent home and protects teacher routes', (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({
      'loginType': 'parent',
      'parent_token': 'fake-parent-token',
      'parent_data': '{"user": {"name": "Test Parent", "phone": "1234567890"}, "children": []}',
    });
    final sharedPrefs = await SharedPreferences.getInstance();
    final prefsService = SharedPreferencesService(sharedPrefs);
    final router = createTestRouter(prefsService);

    await tester.pumpWidget(MaterialApp.router(
      routerConfig: router,
    ));

    await tester.pumpAndSettle();
    
    // Request navigation to parent home (should be allowed)
    router.go('/parent/home');
    await tester.pumpAndSettle();
    expect(router.location, '/parent/home');

    // Try to go to teacher home
    router.go('/home');
    await tester.pumpAndSettle();

    // Verify parent is forced back to parent home
    expect(router.location, '/parent/home');
  });

  testWidgets('Route guard redirects teacher to teacher home and protects parent routes', (WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({
      'loginType': 'teacher',
      'teacher_token': 'fake-teacher-token',
      'auth_token': 'fake-teacher-token',
    });
    final sharedPrefs = await SharedPreferences.getInstance();
    final prefsService = SharedPreferencesService(sharedPrefs);
    final router = createTestRouter(prefsService);

    await tester.pumpWidget(MaterialApp.router(
      routerConfig: router,
    ));

    await tester.pumpAndSettle();
    
    // Request navigation to teacher home (should be allowed)
    router.go('/home');
    await tester.pumpAndSettle();
    expect(router.location, '/home');

    // Try to go to parent home
    router.go('/parent/home');
    await tester.pumpAndSettle();

    // Verify teacher is forced back to teacher home
    expect(router.location, '/home');
  });
}
