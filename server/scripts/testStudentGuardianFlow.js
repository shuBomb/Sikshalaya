require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const axios = require('axios')
const { User, Guardian, StudentGuardian, Student, Teacher } = require('../models')
const { normalizePhone } = require('../utils/phone')

const BASE_URL = 'http://localhost:5000/api'
const SUPERADMIN_EMAIL = 'admin@shikshalaya.in'
const SUPERADMIN_PASSWORD = 'Admin@123'

async function runTests() {
  console.log('--- STARTING STUDENT GUARDIAN FLOW HARDENING INTEGRATION TESTS ---')

  let adminToken = ''

  // 1. Login as Superadmin
  try {
    const adminRes = await axios.post(`${BASE_URL}/auth/login`, {
      email: SUPERADMIN_EMAIL,
      password: SUPERADMIN_PASSWORD
    })
    adminToken = adminRes.data.token
    console.log('Successfully logged in as Superadmin.')
  } catch (err) {
    console.error('Superadmin login failed:', err.message)
    process.exit(1)
  }

  const adminHeaders = { headers: { Authorization: `Bearer ${adminToken}` } }

  // Clean up any existing test records if they remain from a previous crashed run
  await cleanup()

  // 2. Pre-requisites: Create two test students, a teacher, and a parent user linked to both students
  console.log('\n--- SETTING UP TEST DATA ---')
  let teacherUser, parentUser, guardian, studentA, studentB

  try {
    // A. Create a test teacher (to test duplicate teacher phone/email rejection)
    teacherUser = await User.create({
      name: 'Teacher Test',
      email: 'teacher_test@test.com',
      phone: '7777777777',
      role: 'teacher',
      password: 'Password@123',
      isActive: true
    })
    console.log('Created test teacher user.')

    // B. Create a test parent user
    parentUser = await User.create({
      name: 'Ramesh Gupta',
      email: 'guardiana@test.com',
      phone: '9900000001',
      role: 'parent',
      password: 'Password@123',
      isActive: true
    })

    guardian = await Guardian.create({
      userId: parentUser.id,
      name: 'Ramesh Gupta',
      phone: '9900000001',
      email: 'guardiana@test.com',
      isActive: true
    })
    console.log('Created test parent user and guardian.')

    // C. Find a valid schoolId dynamically from database
    const existingStudent = await Student.findOne()
    if (!existingStudent) {
      throw new Error('No existing student found in DB to extract schoolId from!')
    }
    const schoolId = existingStudent.schoolId
    console.log(`Using schoolId: ${schoolId}`)

    // D. Create two test students
    studentA = await Student.create({
      name: 'Aman Gupta',
      admissionNo: 'TEST-A-101',
      schoolId,
      guardianName: 'Ramesh Gupta',
      guardianPhone: '9900000001',
      guardianEmail: 'guardiana@test.com',
      guardianRelation: 'Father',
      isActive: true
    })

    studentB = await Student.create({
      name: 'Amit Gupta',
      admissionNo: 'TEST-B-102',
      schoolId,
      guardianName: 'Ramesh Gupta',
      guardianPhone: '9900000001',
      guardianEmail: 'guardiana@test.com',
      guardianRelation: 'Father',
      isActive: true
    })

    // D. Link both students to the same guardian (siblings)
    await StudentGuardian.create({
      studentId: studentA.id,
      guardianId: guardian.id,
      relation: 'Father',
      isPrimary: true
    })

    await StudentGuardian.create({
      studentId: studentB.id,
      guardianId: guardian.id,
      relation: 'Father',
      isPrimary: true
    })
    console.log('Created students and established sibling links (both linked to same guardian).')

  } catch (err) {
    console.error('Test data setup failed:', err.errors ? err.errors.map(e => e.message) : err)
    process.exit(1)
  }

  // Get count of User and Guardian rows before test
  const initialUserCount = await User.count()
  const initialGuardianCount = await Guardian.count()

  // 3. RUN VALIDATION TESTS
  try {
    // Test 1 & 2 & 3: Update guardian phone & email of Student A in-place, and verify sibling sync
    console.log('\n--- TEST 1, 2, 3: Update phone & email (in-place & sibling sync) ---')
    const updateRes = await axios.put(`${BASE_URL}/students/${studentA.id}`, {
      guardianPhone: '9900000002',
      guardianEmail: 'guardiana_new@test.com',
      guardianName: 'Ramesh Gupta Updated',
      guardianRelation: 'Father'
    }, adminHeaders)

    if (!updateRes.data.success) {
      throw new Error('Edit student API failed.')
    }

    // Verify User and Guardian table counts did not change (No duplicate user/guardian records created)
    const midUserCount = await User.count()
    const midGuardianCount = await Guardian.count()
    console.log(`User row count: Initial=${initialUserCount}, Current=${midUserCount}`)
    console.log(`Guardian row count: Initial=${initialGuardianCount}, Current=${midGuardianCount}`)
    if (midUserCount !== initialUserCount || midGuardianCount !== initialGuardianCount) {
      throw new Error('FAILED: Duplicate user/guardian records were created during edit!')
    }

    // Verify parentUser and guardian records in DB are updated directly
    const updatedUser = await User.findByPk(parentUser.id)
    const updatedGuardian = await Guardian.findByPk(guardian.id)
    console.log(`Parent User Phone: Expected=${normalizePhone('9900000002')}, Actual=${updatedUser.phone}`)
    console.log(`Parent User Email: Expected=guardiana_new@test.com, Actual=${updatedUser.email}`)
    console.log(`Guardian Phone: Expected=${normalizePhone('9900000002')}, Actual=${updatedGuardian.phone}`)
    console.log(`Guardian Email: Expected=guardiana_new@test.com, Actual=${updatedGuardian.email}`)

    if (updatedUser.phone !== normalizePhone('9900000002') || updatedUser.email !== 'guardiana_new@test.com' ||
        updatedGuardian.phone !== normalizePhone('9900000002') || updatedGuardian.email !== 'guardiana_new@test.com') {
      throw new Error('FAILED: User/Guardian records not updated directly in-place.')
    }

    // Verify denormalized Student records are updated (for both Student A and Sibling Student B)
    const dbStudentA = await Student.findByPk(studentA.id)
    const dbStudentB = await Student.findByPk(studentB.id)
    console.log(`Student A Phone: Expected=${normalizePhone('9900000002')}, Actual=${dbStudentA.guardianPhone}`)
    console.log(`Student B (Sibling) Phone: Expected=${normalizePhone('9900000002')}, Actual=${dbStudentB.guardianPhone}`)
    
    if (dbStudentA.guardianPhone !== normalizePhone('9900000002') || dbStudentB.guardianPhone !== normalizePhone('9900000002') ||
        dbStudentA.guardianEmail !== 'guardiana_new@test.com' || dbStudentB.guardianEmail !== 'guardiana_new@test.com') {
      throw new Error('FAILED: Sibling denormalized student fields were not synchronized.')
    }

    // Verify StudentGuardian relationships remain unchanged
    const linksA = await StudentGuardian.findAll({ where: { studentId: studentA.id } })
    const linksB = await StudentGuardian.findAll({ where: { studentId: studentB.id } })
    if (linksA.length !== 1 || linksA[0].guardianId !== guardian.id ||
        linksB.length !== 1 || linksB[0].guardianId !== guardian.id) {
      throw new Error('FAILED: StudentGuardian relationship links were altered or deleted.')
    }
    console.log('Passed: Phone and email successfully updated in-place and synchronized for all siblings.')

    // Test 4: Reject duplicate teacher email
    console.log('\n--- TEST 4: Reject duplicate teacher email ---')
    try {
      await axios.put(`${BASE_URL}/students/${studentA.id}`, {
        guardianEmail: 'teacher_test@test.com',
        guardianPhone: '9900000002'
      }, adminHeaders)
      throw new Error('FAILED: Allowed updating guardian email to a teacher email!')
    } catch (err) {
      if (err.response && err.response.status === 400 && err.response.data.message.includes('already registered')) {
        console.log('Passed: Properly rejected duplicate teacher email with 400 error:', err.response.data.message)
      } else {
        throw err
      }
    }

    // Test 5: Reject duplicate teacher phone
    console.log('\n--- TEST 5: Reject duplicate teacher phone ---')
    try {
      await axios.put(`${BASE_URL}/students/${studentA.id}`, {
        guardianPhone: '7777777777',
        guardianEmail: 'guardiana_new@test.com'
      }, adminHeaders)
      throw new Error('FAILED: Allowed updating guardian phone to a teacher phone!')
    } catch (err) {
      if (err.response && err.response.status === 400 && err.response.data.message.includes('already registered')) {
        console.log('Passed: Properly rejected duplicate teacher phone with 400 error:', err.response.data.message)
      } else {
        throw err
      }
    }

    // Test 6: Verify new credentials login flow
    console.log('\n--- TEST 6: Parent login succeeds with new phone ---')
    const otpRes = await axios.post(`${BASE_URL}/auth/parent/send-otp`, { phone: '9900000002' })
    if (!otpRes.data.success || !otpRes.data.otp) {
      throw new Error('Failed to send OTP to new phone.')
    }

    const verifyRes = await axios.post(`${BASE_URL}/auth/parent/verify-otp`, {
      phone: '9900000002',
      otp: otpRes.data.otp
    })
    if (!verifyRes.data.success || !verifyRes.data.token) {
      throw new Error('Failed to verify OTP with new phone.')
    }
    console.log('Passed: Parent successfully authenticated using new credentials. Token received.')

    // Test 7: Verify old credentials fail to login
    console.log('\n--- TEST 7: Parent login fails with old phone ---')
    try {
      await axios.post(`${BASE_URL}/auth/parent/send-otp`, { phone: '9900000001' })
      throw new Error('FAILED: Allowed sending OTP to outdated/deactivated phone number!')
    } catch (err) {
      if (err.response && err.response.status === 404 && err.response.data.message.includes('No parent account found')) {
        console.log('Passed: Login request using old phone correctly failed with 404:', err.response.data.message)
      } else {
        throw err
      }
    }

  } catch (err) {
    console.error('A test failed:', err.response ? err.response.data : err.message)
    await cleanup()
    process.exit(1)
  }

  // Cleanup after successful test
  await cleanup()
  console.log('\n--- ALL INTEGRATION TESTS PASSED SUCCESSFULLY! ---')
}

async function cleanup() {
  console.log('\nCleaning up test records from database...')
  try {
    const { Op } = require('sequelize')
    
    // 1. Delete StudentGuardians and Students
    const students = await Student.findAll({ where: { admissionNo: ['TEST-A-101', 'TEST-B-102'] } })
    const studentIds = students.map(s => s.id)
    if (studentIds.length > 0) {
      await StudentGuardian.destroy({ where: { studentId: studentIds } })
      await Student.destroy({ where: { id: studentIds } })
    }

    // 2. Find all test Users by email or phone
    const users = await User.findAll({
      where: {
        [Op.or]: [
          { email: ['guardiana@test.com', 'guardiana_new@test.com', 'teacher_test@test.com'] },
          { phone: ['9900000001', '9900000002', '7777777777'] }
        ]
      }
    })
    const userIds = users.map(u => u.id)

    if (userIds.length > 0) {
      // 3. Delete Teachers referencing these userIds
      await Teacher.destroy({ where: { userId: userIds } })

      // 4. Delete Guardians referencing these userIds
      await Guardian.destroy({ where: { userId: userIds } })

      // 5. Delete Users
      await User.destroy({ where: { id: userIds } })
    }

    // Double check cleanup of guardians/users by direct values in case userId was null or not synced
    await Guardian.destroy({ where: { phone: ['9900000001', '9900000002'] } })

    // 6. Delete OtpVerifications
    const { OtpVerification } = require('../models')
    await OtpVerification.destroy({ where: { phone: ['9900000001', '9900000002'] } }).catch(() => {})

    console.log('Cleanup completed successfully.')
  } catch (err) {
    console.error('Error during cleanup:', err.stack || err.message)
  }
}

runTests()
