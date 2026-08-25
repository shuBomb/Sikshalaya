class ApiConstants {
  // Auth endpoints
  static const String login = '/auth/login';
  static const String me = '/auth/me';
  static const String logout = '/auth/logout';
  static const String acceptNorms = '/auth/accept-norms';

  // Parent Auth endpoints
  static const String sendParentOtp = '/auth/parent/send-otp';
  static const String verifyParentOtp = '/auth/parent/verify-otp';
  static const String currentParent = '/auth/parent/me';
  static const String parentLogout = '/auth/parent/logout';

  // Parent feature endpoints
  static const String parentNotifications = '/parent/notifications';
  static const String parentUnreadNotificationsCount = '/parent/notifications/unread-count';
  static const String parentProfile = '/parent/profile';

  // Classes endpoints
  static const String teacherClasses = '/teachers/me/classes';
  static const String teacherChapters = '/teachers/me/chapters';
  static String classDetail(String classId) => '/classes/$classId';

  // Student endpoints
  static const String students = '/students';
  static String studentProfile(String studentId) => '/students/$studentId';
  
  // Behaviour
  static const String behaviourLogs = '/behaviour/logs';
  static const String behaviourMetrics = '/behaviour-metrics';

  // Marks / Assessments endpoints
  static const String assessmentTypes = '/assessments/types';
  static const String assessments = '/assessments';
  static String studentAssessmentMarks(String assessmentId, String studentId) =>
      '/assessments/$assessmentId/marks/$studentId';
  static String submitAssessment(String assessmentId) => '/assessments/$assessmentId/submit';

  // Home / Dashboard
  static const String pendingTasks = '/teachers/me/pending-tasks';

  // Profile / Teacher performance
  static const String performanceSummary = '/teacher-performance/me/summary';
  static const String requestAccountDeletion = '/teachers/me/request-deletion';

  // Leave Applications
  static const String leaveApplications = '/leave-applications/me';

  // Attendance

  static const String attendance = '/attendance';
  static const String teacherAttendance = '/teachers/me/attendance';

  // Notifications & Notices
  static const String notifications = '/teachers/me/notifications';
  static const String notices = '/notices';
  static const String registerToken = '/notifications/register-token';
  static const String unregisterToken = '/notifications/unregister-token';

  // Insights
  static const String studentOverview = '/students/overview';
}

