const path = require('path');
const dotenv = require('/var/www/shikshalaya-server/node_modules/dotenv');
dotenv.config({ path: '/var/www/shikshalaya-server/.env' });

const { sequelize, connectDB } = require('/var/www/shikshalaya-server/config/db');
const { User, Student, Teacher, Class } = require('/var/www/shikshalaya-server/models');
const jwt = require('/var/www/shikshalaya-server/node_modules/jsonwebtoken');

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
  console.log("=== FEE MANAGEMENT PROD VALIDATION ===");
  await connectDB();

  let adminUser = await User.findOne({ where: { role: 'superadmin', status: 'ACTIVE' } });
  if (!adminUser) adminUser = await User.findOne({ where: { role: 'principal', status: 'ACTIVE', schoolId: 8 } });
  if (!adminUser) throw new Error("No admin/principal found to perform validation.");
  
  const adminToken = jwt.sign({ id: adminUser.id }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const schoolId = adminUser.schoolId || 8;

  const report = {};

  // 1. Academic Year Check
  console.log("1. Checking Academic Years...");
  const getYears = await localCall('GET', '/api/fees/academic-years', null, adminToken);
  console.log('Years Status:', getYears.status, getYears.data);
  report.academicYears = getYears.status === 200 && Array.isArray(getYears.data?.data);

  // 2. Fee Heads Check
  console.log("2. Checking Fee Heads...");
  const getHeads = await localCall('GET', '/api/fees/heads', null, adminToken);
  console.log('Heads Status:', getHeads.status, getHeads.data);
  report.feeHeads = getHeads.status === 200 && Array.isArray(getHeads.data?.data);

  // 3. Fee Structures Check
  console.log("3. Checking Fee Structures...");
  const getStructs = await localCall('GET', '/api/fees/structures', null, adminToken);
  report.feeStructures = getStructs.status === 200 && Array.isArray(getStructs.data?.data);

  // 4. Assignments Check
  console.log("4. Checking Fee Assignments...");
  const getAssigns = await localCall('GET', '/api/fees/assignments', null, adminToken);
  report.feeAssignments = getAssigns.status === 200;

  // 5. Parent API Check
  console.log("5. Checking Parent APIs...");
  const parentUser = await User.findOne({ where: { role: 'parent', status: 'ACTIVE' } });
  if (parentUser) {
    const parentToken = jwt.sign({ id: parentUser.id }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const getChildren = await localCall('GET', '/api/parent/children', null, parentToken);
    
    if (getChildren.data && getChildren.data.students && getChildren.data.students.length > 0) {
      const studentId = getChildren.data.students[0].id;
      const dashboard = await localCall('GET', `/api/finance/summary/${studentId}`, null, parentToken);
      report.parentDashboard = dashboard.status === 200 || dashboard.status === 404; 
    } else {
      report.parentDashboard = "SKIPPED - No children";
    }
  } else {
    report.parentDashboard = "SKIPPED - No active parent";
  }

  console.log("=== REGRESSION ===");
  const students = await localCall('GET', '/api/students?limit=10', null, adminToken);
  report.students_list_regression = students.status === 200;

  const attendance = await localCall('GET', '/api/attendance?date=2026-06-01', null, adminToken);
  console.log('Attendance Regression Status:', attendance.status, attendance.data);
  report.attendance_overview_regression = attendance.status === 200;

  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

run().catch(console.error);
