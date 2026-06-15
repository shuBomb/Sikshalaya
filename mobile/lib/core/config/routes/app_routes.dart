import 'package:go_router/go_router.dart';
import '../../../features/auth/presentation/screens/login_screen.dart';
import '../../../features/auth/presentation/screens/splash_screen.dart';
import '../../../features/auth/presentation/screens/norms_screen.dart';
import '../../../features/attendance/presentation/screens/attendance_screen.dart';
import '../../../features/classes/presentation/screens/class_detail_screen.dart';
import '../../../features/classes/presentation/screens/class_list_screen.dart';
import '../../../features/home/presentation/screens/home_shell.dart';
import '../../../features/home/presentation/screens/today_dashboard_screen.dart';
import '../../../features/marks/presentation/screens/marks_entry_screen.dart';
import '../../../features/marks/presentation/screens/marks_picker_screen.dart';
import '../../../features/notifications/presentation/screens/notification_center_screen.dart';
import '../../../features/profile/presentation/screens/profile_screen.dart';
import '../../../features/insights/presentation/screens/insights_class_screen.dart';
import '../../../features/insights/presentation/screens/student_overview_screen.dart';
import '../../../features/student/presentation/screens/student_profile_screen.dart';

class AppRouter {
  static final GoRouter router = GoRouter(
    initialLocation: '/splash',
    routes: [
      GoRoute(path: '/splash', builder: (context, state) => const SplashScreen()),
      GoRoute(path: '/login', builder: (context, state) => const LoginScreen()),
      GoRoute(path: '/norms', builder: (context, state) => const NormsScreen()),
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
