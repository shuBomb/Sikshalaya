import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/providers/core_providers.dart';
import '../../../features/auth/presentation/screens/login_screen.dart';
import '../../../features/auth/presentation/screens/splash_screen.dart';
import '../../../features/auth/presentation/screens/norms_screen.dart';
import '../../../features/auth/presentation/screens/verify_otp_screen.dart';
import '../../../features/parent/presentation/screens/parent_home_screen.dart';
import '../../../features/parent/presentation/screens/parent_shell.dart';
import '../../../features/parent/presentation/screens/parent_fees_screen.dart';
import '../../../features/parent/presentation/screens/parent_notifications_screen.dart';
import '../../../features/parent/presentation/screens/parent_profile_screen.dart';
import '../../../features/parent/presentation/screens/child_details/child_details_screen.dart';
import '../../../features/parent/presentation/providers/parent_providers.dart';
import '../../../features/attendance/presentation/screens/attendance_screen.dart';
import '../../../features/classes/presentation/screens/class_detail_screen.dart';
import '../../../features/classes/presentation/screens/class_list_screen.dart';
import '../../../features/home/presentation/screens/home_shell.dart';
import '../../../features/home/presentation/screens/today_dashboard_screen.dart';
import '../../../features/marks/presentation/screens/marks_entry_screen.dart';
import '../../../features/marks/presentation/screens/marks_picker_screen.dart';
import '../../../features/notifications/presentation/screens/notification_center_screen.dart';
import '../../../features/profile/presentation/screens/profile_screen.dart';
import '../../../features/profile/presentation/screens/leave_application_screen.dart';
import '../../../features/insights/presentation/screens/insights_class_screen.dart';
import '../../../features/insights/presentation/screens/student_overview_screen.dart';
import '../../../features/student/presentation/screens/student_profile_screen.dart';

class AppRouter {
  static final GoRouter router = GoRouter(
    initialLocation: '/splash',
    redirect: (context, state) {
      final container = ProviderScope.containerOf(context);
      final prefs = container.read(sharedPreferencesServiceProvider);
      final loginType = prefs.getLoginType();
      final location = state.location;
      
      // Allow splash, login, and verify-otp without authentication
      if (location.startsWith('/splash') || location.startsWith('/login') || location.startsWith('/verify-otp')) {
        // If already logged in, redirect them to their respective home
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
        // Parent is only allowed on parent routes
        if (!location.startsWith('/parent')) {
          return '/parent/home';
        }
      } else if (loginType == 'teacher') {
        final teacherToken = prefs.getTeacherToken();
        if (teacherToken == null || teacherToken.isEmpty) {
          return '/login';
        }
        // Teacher is not allowed on parent routes
        if (location.startsWith('/parent') || location.startsWith('/verify-otp')) {
          return '/home';
        }
      } else {
        // Not logged in to either role
        return '/login';
      }
      
      return null;
    },
    routes: [
      GoRoute(path: '/splash', builder: (context, state) => const SplashScreen()),
      GoRoute(path: '/login', builder: (context, state) => const LoginScreen()),
      GoRoute(path: '/norms', builder: (context, state) => const NormsScreen()),
      GoRoute(
        path: '/verify-otp',
        builder: (context, state) {
          final phone = state.extra as String? ?? '';
          return VerifyOtpScreen(phone: phone);
        },
      ),
      GoRoute(
        path: '/parent/child/:childId',
        redirect: (context, state) {
          final container = ProviderScope.containerOf(context);
          final childIdStr = state.pathParameters['childId'];
          if (childIdStr != null) {
            final childId = int.tryParse(childIdStr);
            if (childId == null) return '/parent/home';
            final hasAccess = container.read(parentChildAccessValidatorProvider)(childId);
            if (!hasAccess) {
              return '/parent/home';
            }
          }
          return null;
        },
        builder: (context, state) {
          final childId = int.parse(state.pathParameters['childId']!);
          final tab = state.queryParameters['tab']?.toLowerCase();
          int initialTab = 0;
          if (tab == 'attendance') {
            initialTab = 1;
          } else if (tab == 'academics' || tab == 'performance') {
            initialTab = 2;
          } else if (tab == 'behaviour') {
            initialTab = 3;
          } else if (tab == 'fees') {
            initialTab = 4;
          }
          return ChildDetailsScreen(childId: childId, initialTab: initialTab);
        },
      ),
      ShellRoute(
        builder: (context, state, child) => ParentShell(child: child),
        routes: [
          GoRoute(path: '/parent/home', builder: (context, state) => const ParentHomeScreen()),
          GoRoute(path: '/parent/fees', builder: (context, state) => const ParentFeesScreen()),
          GoRoute(path: '/parent/notifications', builder: (context, state) => const ParentNotificationsScreen()),
          GoRoute(path: '/parent/profile', builder: (context, state) => const ParentProfileScreen()),
        ],
      ),
      ShellRoute(
        builder: (context, state, child) => HomeShell(child: child),
        routes: [
          GoRoute(path: '/home', builder: (context, state) => const TodayDashboardScreen()),
          GoRoute(
            path: '/classes',
            builder: (context, state) => const ClassListScreen(),
            routes: [
              GoRoute(
                path: ':classId',
                builder: (context, state) {
                  final classId = state.pathParameters['classId']!;
                  return ClassDetailScreen(classId: classId);
                },
              ),
            ],
          ),
          GoRoute(path: '/notifications', builder: (context, state) => const NotificationCenterScreen()),
          GoRoute(path: '/profile', builder: (context, state) => const ProfileScreen()),
        ],
      ),

      // Accessed from Class Detail — not shell tabs
      GoRoute(
        path: '/attendance/:classId',
        builder: (context, state) {
          final classId = state.pathParameters['classId']!;
          return AttendanceScreen(classId: classId);
        },
      ),
      GoRoute(
        path: '/marks',
        builder: (context, state) => const MarksPickerScreen(),
        routes: [
          GoRoute(
            path: 'entry/:assessmentId',
            builder: (context, state) {
              final assessmentId = state.pathParameters['assessmentId']!;
              return MarksEntryScreen(assessmentId: assessmentId);
            },
          ),
        ],
      ),
      GoRoute(path: '/insights', builder: (context, state) => const InsightsClassScreen()),
      GoRoute(path: '/leave', builder: (context, state) => const LeaveApplicationScreen()),
      GoRoute(path: '/overview', builder: (context, state) => const StudentOverviewScreen()),
      GoRoute(
        path: '/student/:studentId',
        builder: (context, state) {
          final studentId = state.pathParameters['studentId']!;
          return StudentProfileScreen(studentId: studentId);
        },
      ),
      GoRoute(
        path: '/students/:studentId',
        builder: (context, state) {
          final studentId = state.pathParameters['studentId']!;
          return StudentProfileScreen(studentId: studentId);
        },
      ),
    ],
  );
}
