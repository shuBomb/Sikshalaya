const { sequelize, connectDB } = require('../server/config/db')
const { Student, Teacher, User, Class, Guardian, StudentGuardian, DeviceToken, SchoolSettings, School, Attendance, Mark, Fee, BehaviourLog, Assessment } = require('../server/models')
const studentController = require('../server/controllers/studentController')
const teacherController = require('../server/controllers/teacherController')
const schoolController = require('../server/controllers/schoolController')

// Helper to mock req/res
function mockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    jsonPayload: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.jsonPayload = payload
      return this
    }
  }
  return res
}

async function runTests() {
  console.log('🔄 Connecting to database and syncing...')
  await connectDB()

  console.log('🌱 Seeding mock data...')
  
  // 1. School & Settings
  const school = await School.create({
    name: 'Test Pilot Academy',
    city: 'Mumbai',
    state: 'Maharashtra',
    board: 'CBSE'
  })
  const settings = await SchoolSettings.create({
    schoolId: school.id,
    academicYear: '2025-26'
  })

  // 2. Classes (one active, one inactive/future)
  const activeClass = await Class.create({
    schoolId: school.id,
    name: 'Class 10',
    section: 'A',
    academicYear: '2025-26'
  })
  const inactiveClass = await Class.create({
    schoolId: school.id,
    name: 'Class 10',
    section: 'A',
    academicYear: '2026-27' // different year
  })

  // 3. Parent and Guardian
  const rand = Math.floor(Math.random() * 10000000)
  const parentEmail = `parent-${rand}@test.com`
  const parentPhone = `+91999${String(rand).padStart(7, '0')}`
  const teacherEmail = `teacher-${rand}@test.com`
  const teacherPhone = `+91888${String(rand).padStart(7, '0')}`

  const parentUser = await User.create({
    name: 'Parent User',
    email: parentEmail,
    role: 'parent',
    phone: parentPhone,
    password: 'password123',
    isActive: true
  })
  const guardian = await Guardian.create({
    userId: parentUser.id,
    name: 'Parent User',
    phone: parentPhone,
    isActive: true
  })

  // 4. Student
  const student = await Student.create({
    schoolId: school.id,
    classId: activeClass.id,
    name: 'Student A',
    admissionNo: 'ADM001',
    isActive: true
  })

  // Link Student and Guardian
  await StudentGuardian.create({
    studentId: student.id,
    guardianId: guardian.id,
    relation: 'Father'
  })

  // 5. Teacher and Teacher User
  const teacherUser = await User.create({
    name: 'Teacher User',
    email: teacherEmail,
    role: 'teacher',
    phone: teacherPhone,
    password: 'password123',
    isActive: true
  })
  const teacher = await Teacher.create({
    userId: teacherUser.id,
    schoolId: school.id,
    name: 'Teacher User',
    email: teacherEmail,
    employeeId: 'EMP001',
    isActive: true
  })

  // 6. Device Token
  const testTokenStr = `test_token_${Math.floor(Math.random() * 10000000)}`
  await DeviceToken.create({
    userId: teacherUser.id,
    token: testTokenStr,
    platform: 'android',
    isActive: true
  })

  // 7. Academic / Historical Data
  const attendance = await Attendance.create({
    schoolId: school.id,
    classId: activeClass.id,
    date: '2026-06-24',
    takenBy: teacher.id,
    records: [
      { studentId: student.id, status: 'present' }
    ]
  })
  const assessment = await Assessment.create({
    schoolId: school.id,
    classNum: 10,
    section: 'A',
    subjectId: 'Math',
    type: 'class',
    title: 'Quiz 1',
    maxMarks: 30,
    passMarks: 12
  })
  const mark = await Mark.create({
    studentId: student.id,
    assessmentId: assessment.id,
    marksObtained: 25,
    isAbsent: false
  })
  const fee = await Fee.create({
    schoolId: school.id,
    studentId: student.id,
    term: 'Term 1',
    dueDate: '2026-07-01',
    totalAmount: 1000,
    paidAmount: 0,
    status: 'pending'
  })
  const behaviour = await BehaviourLog.create({
    schoolId: school.id,
    studentId: student.id,
    loggedBy: teacherUser.id,
    date: '2026-06-24',
    preset: 'Helpful',
    kind: 'positive',
    weight: 2
  })

  console.log('✅ Mock data seeded. Running tests...\n')

  let passed = true

  // ----------------------------------------------------
  // TEST 1: Student Delete Preview
  // ----------------------------------------------------
  console.log('🧪 TEST 1: Student Delete Preview')
  const attRecord = await Attendance.findOne({ where: { id: attendance.id } })
  console.log('RECORDS VALUE TYPE:', typeof attRecord.records)
  console.log('RECORDS VALUE:', JSON.stringify(attRecord.records))
  
  const previewRes = mockRes()
  await studentController.getDeletePreview({ params: { id: student.id } }, previewRes, (err) => console.error(err))
  const pData = previewRes.jsonPayload
  console.log('Preview output:', pData)
  if (
    pData &&
    pData.success === true &&
    pData.attendanceCount === 1 &&
    pData.marksCount === 1 &&
    pData.feesCount === 1 &&
    pData.behaviourCount === 1 &&
    pData.guardianLinksCount === 1
  ) {
    console.log('✅ TEST 1 PASSED')
  } else {
    console.error('❌ TEST 1 FAILED')
    passed = false
  }

  // ----------------------------------------------------
  // TEST 2: Student Deactivation & Idempotency
  // ----------------------------------------------------
  console.log('\n🧪 TEST 2: Student Deactivation (Soft only, Relationships intact)')
  const delRes1 = mockRes()
  await studentController.deleteStudent({ params: { id: student.id } }, delRes1, (err) => console.error(err))
  
  // Reload models to verify state
  const updatedStudent = await Student.findByPk(student.id)
  const reloadedGuardian = await Guardian.findByPk(guardian.id)
  const reloadedParentUser = await User.findByPk(parentUser.id)

  console.log(`Student isActive: ${updatedStudent.isActive} (Expected: false)`)
  console.log(`Guardian isActive: ${reloadedGuardian.isActive} (Expected: true)`)
  console.log(`Parent User isActive: ${reloadedParentUser.isActive} (Expected: true)`)

  if (
    updatedStudent.isActive === false &&
    reloadedGuardian.isActive === true &&
    reloadedParentUser.isActive === true
  ) {
    console.log('✅ TEST 2A (Soft Delete & Parent Intact) PASSED')
  } else {
    console.error('❌ TEST 2A FAILED')
    passed = false
  }

  // Test idempotency
  const delRes2 = mockRes()
  await studentController.deleteStudent({ params: { id: student.id } }, delRes2, (err) => console.error(err))
  console.log('Idempotent response:', delRes2.jsonPayload)
  if (delRes2.jsonPayload && delRes2.jsonPayload.success === true && delRes2.jsonPayload.message === 'Student already inactive') {
    console.log('✅ TEST 2B (Student Idempotency) PASSED')
  } else {
    console.error('❌ TEST 2B FAILED')
    passed = false
  }

  // ----------------------------------------------------
  // TEST 3: Teacher Deactivation Blocked if Active class
  // ----------------------------------------------------
  console.log('\n🧪 TEST 3: Teacher Deactivation Blocked when Assigned to Active Class')
  await teacher.update({ classTeacherId: teacher.id }) // assign to teacher
  await activeClass.update({ classTeacherId: teacher.id })

  const teachDelRes1 = mockRes()
  await teacherController.deleteTeacher({ params: { id: teacher.id } }, teachDelRes1, (err) => console.error(err))
  console.log('Deactivate blocked output:', teachDelRes1.jsonPayload)
  
  if (teachDelRes1.statusCode === 400 && teachDelRes1.jsonPayload && teachDelRes1.jsonPayload.success === false) {
    console.log('✅ TEST 3 PASSED')
  } else {
    console.error('❌ TEST 3 FAILED')
    passed = false
  }

  // ----------------------------------------------------
  // TEST 4: Teacher Deactivation Allowed if Inactive class or unassigned
  // ----------------------------------------------------
  console.log('\n🧪 TEST 4: Teacher Deactivation Allowed when not assigned to active class')
  // Reassign activeClass away, but assign teacher to inactive/future academic class
  await activeClass.update({ classTeacherId: null })
  await inactiveClass.update({ classTeacherId: teacher.id })

  // Verify preview endpoint
  const teachPreviewRes = mockRes()
  await teacherController.getDeletePreview({ params: { id: teacher.id } }, teachPreviewRes, (err) => console.error(err))
  console.log('Teacher preview output:', teachPreviewRes.jsonPayload)
  if (teachPreviewRes.jsonPayload && teachPreviewRes.jsonPayload.success === true && teachPreviewRes.jsonPayload.canDeactivate === true) {
    console.log('Teacher preview success check passed')
  }

  const teachDelRes2 = mockRes()
  await teacherController.deleteTeacher({ params: { id: teacher.id } }, teachDelRes2, (err) => console.error(err))
  
  const updatedTeacher = await Teacher.findByPk(teacher.id)
  const reloadedTeacherUser = await User.findByPk(teacherUser.id)
  const reloadedTokens = await DeviceToken.findAll({ where: { userId: teacherUser.id } })

  console.log(`Teacher isActive: ${updatedTeacher.isActive} (Expected: false)`)
  console.log(`Teacher User isActive: ${reloadedTeacherUser.isActive} (Expected: false)`)
  console.log(`Device tokens count: ${reloadedTokens.length} (Expected: 0)`)

  if (
    updatedTeacher.isActive === false &&
    reloadedTeacherUser.isActive === false &&
    reloadedTokens.length === 0
  ) {
    console.log('✅ TEST 4 PASSED')
  } else {
    console.error('❌ TEST 4 FAILED')
    passed = false
  }

  // Test teacher idempotency
  const teachDelRes3 = mockRes()
  await teacherController.deleteTeacher({ params: { id: teacher.id } }, teachDelRes3, (err) => console.error(err))
  console.log('Teacher Idempotent response:', teachDelRes3.jsonPayload)
  if (teachDelRes3.jsonPayload && teachDelRes3.jsonPayload.success === true && teachDelRes3.jsonPayload.message === 'Teacher already inactive') {
    console.log('✅ TEST 4B (Teacher Idempotency) PASSED')
  } else {
    console.error('❌ TEST 4B FAILED')
    passed = false
  }

  // ----------------------------------------------------
  // TEST 5: Class Delete Preview and Deletion Disabled
  // ----------------------------------------------------
  console.log('\n🧪 TEST 5: Class Deletion')
  const { canDeleteClass } = require('../server/services/deleteValidationService')
  const classValidation = await canDeleteClass(activeClass.id)
  console.log('Class preview metrics:', classValidation)
  if (
    classValidation &&
    classValidation.studentCount === 1 &&
    classValidation.attendanceCount === 1 &&
    classValidation.assessmentCount === 1
  ) {
    console.log('✅ TEST 5A (Class preview counts) PASSED')
  } else {
    console.error('❌ TEST 5A FAILED')
    passed = false
  }

  // ----------------------------------------------------
  // TEST 6: School Deletion Disabled
  // ----------------------------------------------------
  console.log('\n🧪 TEST 6: School Deletion')
  const schoolDelRes = mockRes()
  await schoolController.deleteSchool({ params: { id: school.id } }, schoolDelRes, (err) => console.error(err))
  console.log('School delete response:', schoolDelRes.statusCode, schoolDelRes.jsonPayload)
  if (schoolDelRes.statusCode === 400 && schoolDelRes.jsonPayload && schoolDelRes.jsonPayload.message === 'School deletion is disabled.') {
    console.log('✅ TEST 6 PASSED')
  } else {
    console.error('❌ TEST 6 FAILED')
    passed = false
  }

  // ----------------------------------------------------
  // CLEANUP
  // ----------------------------------------------------
  console.log('\n🧹 Cleaning up test database records...')
  await Attendance.destroy({ where: { id: attendance.id } })
  await Mark.destroy({ where: { id: mark.id } })
  await Assessment.destroy({ where: { id: assessment.id } })
  await Fee.destroy({ where: { id: fee.id } })
  await BehaviourLog.destroy({ where: { id: behaviour.id } })
  await StudentGuardian.destroy({ where: { studentId: student.id } })
  await Student.destroy({ where: { id: student.id } })
  await Guardian.destroy({ where: { id: guardian.id } })
  await User.destroy({ where: { id: parentUser.id } })
  await Teacher.destroy({ where: { id: teacher.id } })
  await User.destroy({ where: { id: teacherUser.id } })
  await Class.destroy({ where: { id: activeClass.id } })
  await Class.destroy({ where: { id: inactiveClass.id } })
  await SchoolSettings.destroy({ where: { id: settings.id } })
  await School.destroy({ where: { id: school.id } })

  console.log('\n=== TEST RUN FINISHED ===')
  if (passed) {
    console.log('🎉 ALL TESTS PASSED SUCCESSFULLY!')
    process.exit(0)
  } else {
    console.error('❌ SOME TESTS FAILED!')
    process.exit(1)
  }
}

runTests().catch(err => {
  console.error('Fatal test execution error:', err)
  process.exit(1)
})
