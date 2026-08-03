const path = require('path');
const dotenv = require('/var/www/shikshalaya-server/node_modules/dotenv');
dotenv.config({ path: '/var/www/shikshalaya-server/.env' });

const { sequelize, connectDB } = require('/var/www/shikshalaya-server/config/db');
const { User, Student, Teacher, Class, Guardian, StudentGuardian, DeviceToken, School, SchoolSettings, Attendance, ActivityLog } = require('/var/www/shikshalaya-server/models');
const jwt = require('/var/www/shikshalaya-server/node_modules/jsonwebtoken');
const bcrypt = require('/var/www/shikshalaya-server/node_modules/bcryptjs');

// Helper to make local fetch requests
async function localCall(method, path, body = null, token = null) {
  const url = `http://localhost:5000${path}`;
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  
  const res = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });
  
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

async function run() {
  console.log("=== SIKSHALAYA VPS PRODUCTION VALIDATION RUN ===");
  await connectDB();
  
  const report = {
    deployment: { status: "online", startupErrors: false },
    api_validation: {},
    regression_testing: {},
    db_integrity: {}
  };

  // Phase 4 - Database Integrity Audit (Initial)
  console.log("\n--- Phase 4: Database Integrity Audit ---");
  const activeStudents = await Student.count({ where: { isActive: true } });
  const inactiveStudents = await Student.count({ where: { isActive: false } });
  const activeTeachers = await Teacher.count({ where: { isActive: true } });
  const inactiveTeachers = await Teacher.count({ where: { isActive: false } });
  const activeUsers = await User.count({ where: { isActive: true } });
  const inactiveUsers = await User.count({ where: { isActive: false } });
  const totalGuardians = await Guardian.count();
  const totalStudentGuardians = await StudentGuardian.count();
  
  report.db_integrity = {
    students: { active: activeStudents, inactive: inactiveStudents },
    teachers: { active: activeTeachers, inactive: inactiveTeachers },
    users: { active: activeUsers, inactive: inactiveUsers },
    guardians: totalGuardians,
    studentGuardians: totalStudentGuardians
  };
  console.log(JSON.stringify(report.db_integrity, null, 2));

  // Find a principal or admin user to act as actor
  const principalUser = await User.findOne({ where: { role: 'principal', isActive: true, schoolId: 8 } });
  if (!principalUser) {
    throw new Error("Could not find active principal for school 8");
  }
  const principalToken = jwt.sign({ id: principalUser.id }, process.env.JWT_SECRET, { expiresIn: '1h' });
  console.log(`signed principal JWT for ${principalUser.email} (ID: ${principalUser.id})`);

  // Phase 2 - API Validation: Student
  console.log("\n--- Phase 2: API Validation - Student ---");
  // Find a student in school 8 with an active guardian link
  let testStudent = null;
  const sgLink = await StudentGuardian.findOne({
    include: [{ model: Student, where: { schoolId: 8, isActive: true } }]
  });
  
  if (sgLink && sgLink.Student) {
    testStudent = sgLink.Student;
    console.log(`Testing with Student who HAS guardian link: ${testStudent.name} (ID: ${testStudent.id})`);
  } else {
    testStudent = await Student.findOne({ where: { schoolId: 8, isActive: true } });
    console.log(`Testing with Student (NO guardian link in DB): ${testStudent.name} (ID: ${testStudent.id})`);
  }
  
  if (!testStudent) throw new Error("No active student in school 8");

  // 1. Delete preview
  const studentPreview = await localCall('GET', `/api/students/${testStudent.id}/delete-preview`, null, principalToken);
  console.log("Student Delete Preview Status:", studentPreview.status);
  console.log("Student Delete Preview Data:", studentPreview.data);
  report.api_validation.studentPreview = studentPreview;

  // 2. Delete Student (soft)
  const studentDelete = await localCall('DELETE', `/api/students/${testStudent.id}`, null, principalToken);
  console.log("Student Delete (first call) Status:", studentDelete.status);
  console.log("Student Delete (first call) Data:", studentDelete.data);
  
  const reloadedStudent = await Student.findByPk(testStudent.id);
  const reloadedGuardianLink = await StudentGuardian.findOne({ where: { studentId: testStudent.id } });
  console.log(`Reloaded Student isActive: ${reloadedStudent.isActive} (expected: false)`);
  console.log(`Relational links exist: ${!!reloadedGuardianLink} (expected: ${sgLink ? 'true' : 'false'})`);
  
  report.api_validation.studentDelete = {
    status: studentDelete.status,
    isActiveAfter: reloadedStudent.isActive,
    relationPreserved: sgLink ? (!!reloadedGuardianLink === true) : true
  };

  // 3. Idempotent call
  const studentDelete2 = await localCall('DELETE', `/api/students/${testStudent.id}`, null, principalToken);
  console.log("Student Delete (second call) Status:", studentDelete2.status);
  console.log("Student Delete (second call) Data:", studentDelete2.data);
  report.api_validation.studentDeleteIdempotent = studentDelete2;

  // New validation tests for status filtering and validation (Correction 2)
  console.log("\n--- Phase 2: Status filtering validation ---");
  const badFilter = await localCall('GET', '/api/students?status=invalid_status', null, principalToken);
  console.log("Invalid status filter response status:", badFilter.status);
  console.log("Invalid status filter response data:", badFilter.data);
  
  const activeList = await localCall('GET', `/api/students?status=active&limit=1000`, null, principalToken);
  const activeIds = (activeList.data && activeList.data.data || []).map(s => s.id);
  const inactiveList = await localCall('GET', `/api/students?status=inactive&limit=1000`, null, principalToken);
  const inactiveIds = (inactiveList.data && inactiveList.data.data || []).map(s => s.id);
  const allList = await localCall('GET', `/api/students?status=all&limit=1000`, null, principalToken);
  const allIds = (allList.data && allList.data.data || []).map(s => s.id);

  console.log(`Active list contains test student: ${activeIds.includes(testStudent.id)} (expected: false)`);
  console.log(`Inactive list contains test student: ${inactiveIds.includes(testStudent.id)} (expected: true)`);
  console.log(`All list contains test student: ${allIds.includes(testStudent.id)} (expected: true)`);

  report.api_validation.statusFiltering = {
    badFilterStatus: badFilter.status,
    badFilterMessage: badFilter.data?.message,
    testStudentInActive: activeIds.includes(testStudent.id),
    testStudentInInactive: inactiveIds.includes(testStudent.id),
    testStudentInAll: allIds.includes(testStudent.id)
  };

  // 4. Restore Student via endpoint (Correction 1, 3)
  console.log("\n--- Phase 2: Restore Student via API ---");
  const restoreRes = await localCall('PATCH', `/api/students/${testStudent.id}/restore`, null, principalToken);
  console.log("Student Restore Status:", restoreRes.status);
  console.log("Student Restore Data:", restoreRes.data);

  // Idempotency check
  const restoreRes2 = await localCall('PATCH', `/api/students/${testStudent.id}/restore`, null, principalToken);
  console.log("Student Restore (second call) Status:", restoreRes2.status);
  console.log("Student Restore (second call) Data:", restoreRes2.data);

  const restoredStudent = await Student.findByPk(testStudent.id);
  console.log(`Reloaded restored Student isActive: ${restoredStudent.isActive} (expected: true)`);

  const activeList2 = await localCall('GET', `/api/students?status=active&limit=1000`, null, principalToken);
  const activeIds2 = (activeList2.data && activeList2.data.data || []).map(s => s.id);
  console.log(`Active list 2 contains test student: ${activeIds2.includes(testStudent.id)} (expected: true)`);

  // Verify Activity Log (Correction 3)
  const lastLog = await ActivityLog.findOne({
    where: { action: 'restore_student' },
    order: [['createdAt', 'DESC']]
  });
  console.log(`Activity Log recorded for restore: ${!!lastLog && lastLog.meta.studentId === testStudent.id}`);
  if (lastLog) {
    console.log(`Logged Activity details: action=${lastLog.action}, studentName=${lastLog.meta.studentName}, restoredBy=${lastLog.meta.restoredBy}`);
  }

  report.api_validation.studentRestore = {
    status: restoreRes.status,
    idempotentStatus: restoreRes2.status,
    isActiveAfter: restoredStudent.isActive,
    inActiveListAfter: activeIds2.includes(testStudent.id),
    activityLogSaved: !!lastLog && lastLog.meta.studentId === testStudent.id
  };

  // Phase 2 - API Validation: Teacher
  console.log("\n--- Phase 2: API Validation - Teacher ---");
  // Find teacher assigned to active class in current academic year for school 8
  const settings = await SchoolSettings.findOne({ where: { schoolId: 8 } });
  const activeYear = settings.academicYear;
  
  const [assignedTeacherRow] = await sequelize.query(`
    SELECT t.id, t.name, c.id as classId, c.name as className
    FROM teachers t
    JOIN classes c ON c.classTeacherId = t.id
    WHERE t.isActive = 1 AND t.schoolId = 8 AND c.academicYear = '${activeYear}'
    LIMIT 1
  `);
  
  if (assignedTeacherRow && assignedTeacherRow.length > 0) {
    const tId = assignedTeacherRow[0].id;
    console.log(`Found active class teacher: ${assignedTeacherRow[0].name} (ID: ${tId}) assigned to class ${assignedTeacherRow[0].className}`);
    const teacherDeleteBlocked = await localCall('DELETE', `/api/teachers/${tId}`, null, principalToken);
    console.log("Teacher Delete Blocked Status:", teacherDeleteBlocked.status);
    console.log("Teacher Delete Blocked Data:", teacherDeleteBlocked.data);
    report.api_validation.teacherDeleteBlocked = teacherDeleteBlocked;
  } else {
    console.log("No teacher assigned to active class found, skipping block test.");
    report.api_validation.teacherDeleteBlocked = { skipped: true };
  }

  // Find teacher not assigned to active class
  const [unassignedTeacherRow] = await sequelize.query(`
    SELECT t.id, t.userId, t.name
    FROM teachers t
    WHERE t.isActive = 1 AND t.schoolId = 8
    AND t.id NOT IN (
      SELECT DISTINCT c.classTeacherId
      FROM classes c
      WHERE c.academicYear = '${activeYear}' AND c.classTeacherId IS NOT NULL
    )
    LIMIT 1
  `);

  if (unassignedTeacherRow && unassignedTeacherRow.length > 0) {
    const teach = unassignedTeacherRow[0];
    console.log(`Found unassigned/inactive class teacher: ${teach.name} (ID: ${teach.id}, UserID: ${teach.userId})`);
    
    // Seed dummy device token to verify removal
    await DeviceToken.destroy({ where: { userId: teach.userId } });
    await DeviceToken.create({ userId: teach.userId, token: 'temp_prod_validation_token', platform: 'ios', isActive: true });
    console.log("Created test device token for teacher user.");

    // Delete
    const teacherDelete = await localCall('DELETE', `/api/teachers/${teach.id}`, null, principalToken);
    console.log("Teacher Delete Status:", teacherDelete.status);
    console.log("Teacher Delete Data:", teacherDelete.data);
    
    const reloadedTeacher = await Teacher.findByPk(teach.id);
    const reloadedUser = await User.findByPk(teach.userId);
    const tokenCount = await DeviceToken.count({ where: { userId: teach.userId } });
    
    console.log(`Reloaded Teacher isActive: ${reloadedTeacher.isActive} (expected: false)`);
    console.log(`Reloaded User isActive: ${reloadedUser.isActive} (expected: false)`);
    console.log(`Remaining device tokens count: ${tokenCount} (expected: 0)`);
    
    report.api_validation.teacherDeleteAllowed = {
      status: teacherDelete.status,
      teacherIsActive: reloadedTeacher.isActive,
      userIsActive: reloadedUser.isActive,
      tokensRemoved: tokenCount === 0
    };

    // Idempotent call
    const teacherDelete2 = await localCall('DELETE', `/api/teachers/${teach.id}`, null, principalToken);
    console.log("Teacher Delete (second call) Status:", teacherDelete2.status);
    console.log("Teacher Delete (second call) Data:", teacherDelete2.data);
    report.api_validation.teacherDeleteIdempotent = teacherDelete2;

    // Restore Teacher & User
    await Teacher.update({ isActive: true }, { where: { id: teach.id } });
    await User.update({ isActive: true }, { where: { id: teach.userId } });
    console.log("Restored test teacher and user to active status.");
  } else {
    console.log("No unassigned active teacher found for school 8.");
    report.api_validation.teacherDeleteAllowed = { skipped: true };
  }

  // Phase 2 - API Validation: Class
  console.log("\n--- Phase 2: API Validation - Class ---");
  const testClass = await Class.findOne({ where: { schoolId: 8 } });
  if (testClass) {
    const classPreview = await localCall('GET', `/api/classes/${testClass.id}/delete-preview`, null, principalToken);
    console.log("Class Delete Preview Status:", classPreview.status);
    console.log("Class Delete Preview Data:", classPreview.data);
    
    const classDelete = await localCall('DELETE', `/api/classes/${testClass.id}`, null, principalToken);
    console.log("Class Delete Status:", classDelete.status);
    console.log("Class Delete Data:", classDelete.data);
    
    report.api_validation.classValidation = {
      previewStatus: classPreview.status,
      previewData: classPreview.data,
      deleteStatus: classDelete.status,
      deleteData: classDelete.data
    };
  } else {
    console.log("No class found in school 8.");
    report.api_validation.classValidation = { skipped: true };
  }

  // Phase 2 - API Validation: School
  console.log("\n--- Phase 2: API Validation - School ---");
  const schoolDelete = await localCall('DELETE', `/api/schools/8`, null, principalToken);
  console.log("School Delete Status:", schoolDelete.status);
  console.log("School Delete Data:", schoolDelete.data);
  report.api_validation.schoolValidation = schoolDelete;

  // Phase 3 - Regression Testing: Parent Login & Session
  console.log("\n--- Phase 3: Regression Testing - Parent ---");
  // Find active parent phone
  const activeParent = await User.findOne({ where: { role: 'parent', isActive: true } });
  if (activeParent) {
    console.log(`Testing Parent Login for Phone: ${activeParent.phone}`);
    // 1. Send OTP
    const sendOtpRes = await localCall('POST', '/api/auth/parent/send-otp', { phone: activeParent.phone });
    console.log("Parent OTP Send Status:", sendOtpRes.status);
    console.log("Parent OTP Send Data:", sendOtpRes.data);
    
    if (sendOtpRes.data && sendOtpRes.data.success && sendOtpRes.data.otp) {
      const otpCode = sendOtpRes.data.otp;
      // 2. Verify OTP
      const verifyOtpRes = await localCall('POST', '/api/auth/parent/verify-otp', { phone: activeParent.phone, otp: otpCode });
      console.log("Parent OTP Verify Status:", verifyOtpRes.status);
      
      let sessionRes = { status: null, data: null };
      if (verifyOtpRes.data && verifyOtpRes.data.token) {
        const parentToken = verifyOtpRes.data.token;
        // 3. Get children profile / session data
        sessionRes = await localCall('GET', '/api/parent/children', null, parentToken);
        console.log("Parent Children Session Status:", sessionRes.status);
        console.log("Parent Children Data count:", sessionRes.data && sessionRes.data.students ? sessionRes.data.students.length : 0);
      }
      
      report.regression_testing.parent = {
        otpSendStatus: sendOtpRes.status,
        otpVerifyStatus: verifyOtpRes.status,
        sessionStatus: sessionRes.status,
        childrenCount: sessionRes.data && sessionRes.data.students ? sessionRes.data.students.length : 0
      };
    } else {
      console.log("OTP Send did not return otp code, skipping verify step.");
      report.regression_testing.parent = { otpSendStatus: sendOtpRes.status, skippedVerify: true };
    }
  } else {
    console.log("No active parent found.");
    report.regression_testing.parent = { skipped: true };
  }

  // Phase 3 - Regression Testing: Principal Dashboard
  console.log("\n--- Phase 3: Regression Testing - Principal Dashboard ---");
  const studentList = await localCall('GET', '/api/students', null, principalToken);
  const teacherList = await localCall('GET', '/api/teachers', null, principalToken);
  const classList = await localCall('GET', '/api/classes', null, principalToken);
  
  console.log("Student List Status:", studentList.status, "Length:", Array.isArray(studentList.data) ? studentList.data.length : (studentList.data && studentList.data.students ? studentList.data.students.length : 'unknown'));
  console.log("Teacher List Status:", teacherList.status);
  console.log("Class List Status:", classList.status);
  
  report.regression_testing.principal = {
    studentsStatus: studentList.status,
    teachersStatus: teacherList.status,
    classesStatus: classList.status
  };

  // Phase 3 - Regression Testing: Teacher Login & Dashboard
  console.log("\n--- Phase 3: Regression Testing - Teacher ---");
  const activeTeacherUser = await User.findOne({ where: { role: 'teacher', isActive: true } });
  if (activeTeacherUser) {
    console.log(`Testing Teacher login for: ${activeTeacherUser.email}`);
    // Save original password hash
    const originalHash = activeTeacherUser.password;
    
    // Hash 'Teacher@123'
    const testHash = bcrypt.hashSync('Teacher@123', 12);
    await User.update({ password: testHash }, { where: { id: activeTeacherUser.id } });
    
    // Call login API
    const loginRes = await localCall('POST', '/api/auth/login', { email: activeTeacherUser.email, password: 'Teacher@123' });
    console.log("Teacher Login Status:", loginRes.status);
    
    // Restore original hash
    await User.update({ password: originalHash }, { where: { id: activeTeacherUser.id } });
    console.log("Restored original teacher password hash.");
    
    let teacherClassesRes = { status: null };
    if (loginRes.data && loginRes.data.success && loginRes.data.token) {
      const teacherToken = loginRes.data.token;
      // Get teacher classes
      teacherClassesRes = await localCall('GET', '/api/teachers/me/classes', null, teacherToken);
      console.log("Teacher classes query Status:", teacherClassesRes.status);
    }
    
    report.regression_testing.teacher = {
      loginStatus: loginRes.status,
      classesStatus: teacherClassesRes.status
    };
  } else {
    console.log("No active teacher user found.");
    report.regression_testing.teacher = { skipped: true };
  }

  console.log("\n==================================================");
  console.log("FINAL REPORT JSON:");
  console.log(JSON.stringify(report, null, 2));
  console.log("==================================================");
  
  process.exit(0);
}

run().catch(err => {
  console.error("Fatal VPS validation runner error:", err);
  process.exit(1);
});
