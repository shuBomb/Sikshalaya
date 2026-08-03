const { connectDB, sequelize } = require('../config/db')
const {
  AcademicYear,
  FinancialSettings,
  FeeHead,
  FeeStructure,
  FeeStructureItem,
  LateFeeRule,
  StudentFinancialAccount,
  FeeAssignment,
  StudentInstallmentSchedule,
  StudentFeeAssignmentHistory,
  Class,
  Student,
  User,
  School
} = require('../models')

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function runTests() {
  console.log('🚀 Starting Phase 1 Fee Management Verification Suite...')

  // 1. Connect and Sync Database
  await connectDB()
  await sequelize.sync({ force: true }) // Wipe and fresh sync for testing
  console.log('✅ Fresh database synced')

  const schoolId = 999
  const userId = 1001

  // Create a dummy school first to satisfy foreign keys
  await School.create({
    id: schoolId,
    name: 'Test School',
    city: 'City',
    state: 'State',
    status: 'active'
  })

  // Create a dummy principal user for audits
  const principal = await User.create({
    id: userId,
    name: 'Principal Test',
    email: 'principal@test.com',
    password: 'passwordhash',
    role: 'principal',
    schoolId
  })

  const reqMock = {
    user: principal
  }

  // =========================================================================
  // TEST 1: Academic Year Validation
  // =========================================================================
  console.log('\n--- Test 1: Academic Year Validation ---')
  
  const controller = require('../controllers/feeController')

  // Mock res object
  const mockRes = () => {
    const res = {}
    res.status = (code) => { res.statusCode = code; return res }
    res.json = (data) => { res.body = data; return res }
    return res
  }

  // A. Create Year A (Active)
  const res1 = mockRes()
  await controller.createAcademicYear({
    user: principal,
    body: { name: '2026-27', startDate: '2026-04-01', endDate: '2027-03-31', status: 'ACTIVE' }
  }, res1, (err) => { throw err })

  console.log('Created Year A status:', res1.body.success, 'Data:', res1.body.data?.name)
  if (!res1.body.success) throw new Error('Failed to create active academic year')

  // B. Try creating a second active year -> should fail
  const res2 = mockRes()
  await controller.createAcademicYear({
    user: principal,
    body: { name: '2027-28', startDate: '2027-04-01', endDate: '2028-03-31', status: 'ACTIVE' }
  }, res2, (err) => { throw err })

  console.log('Second active year rejected correctly?', res2.statusCode === 400, 'Msg:', res2.body.message)
  if (res2.body.success) throw new Error('Allowed duplicate active academic year')

  // C. Try archiving active year -> should fail
  const res3 = mockRes()
  await controller.archiveAcademicYear({
    user: principal,
    params: { id: res1.body.data.id }
  }, res3, (err) => { throw err })

  console.log('Archiving active year rejected correctly?', res3.statusCode === 400, 'Msg:', res3.body.message)
  if (res3.body.success) throw new Error('Allowed archiving of active academic year')

  // =========================================================================
  // TEST 2: Fee Head displayOrder Sorting
  // =========================================================================
  console.log('\n--- Test 2: Fee Head Display Order Sorting ---')

  const fh1 = await FeeHead.create({ schoolId, name: 'Tuition Fee', displayOrder: 2, createdBy: userId })
  const fh2 = await FeeHead.create({ schoolId, name: 'Admission Fee', displayOrder: 1, createdBy: userId })

  const resHeads = mockRes()
  await controller.getFeeHeads({ user: principal }, resHeads, (err) => { throw err })

  const headNames = resHeads.body.data.map(h => h.name)
  console.log('Sorted Fee Heads:', headNames)
  if (headNames[0] !== 'Admission Fee' || headNames[1] !== 'Tuition Fee') {
    throw new Error('Fee heads not sorted by displayOrder')
  }

  // =========================================================================
  // TEST 3: Student Provisioning Hook & Account Generation
  // =========================================================================
  console.log('\n--- Test 3: Student Provisioning & Financial Account Hook ---')

  const dummyClass = await Class.create({
    schoolId,
    name: 'Grade 10',
    section: 'A',
    academicYear: '2026-27'
  })

  // Create student using studentProvisioningService
  const { provisionStudent } = require('../services/studentProvisioningService')
  
  const studentData = {
    name: 'John Doe',
    admissionNo: 'ADM-999-001',
    classId: dummyClass.id,
    guardianPhone: '+919999999999',
    guardianName: 'Jane Doe',
    guardianEmail: 'jane@test.com',
    guardianRelation: 'Mother'
  }

  const student = await sequelize.transaction(async (t) => {
    return await provisionStudent(studentData, { schoolId, transaction: t })
  })

  console.log('Student provisioned. Student ID:', student.id)
  
  // Verify financial account auto-generated
  const account = await StudentFinancialAccount.findOne({ where: { studentId: student.id } })
  console.log('Auto-created Financial Account Number:', account?.accountNumber, 'Status:', account?.status)
  if (!account || account.status !== 'ACTIVE') {
    throw new Error('StudentFinancialAccount was not auto-created during provisioning')
  }

  // =========================================================================
  // TEST 4: Fee Structure Duplication & Versioning
  // =========================================================================
  console.log('\n--- Test 4: Fee Structure Duplication & Versioning ---')

  // Create structure
  const structurePayload = {
    name: 'Class 10 General Fee',
    academicYearId: res1.body.data.id,
    effectiveFrom: '2026-04-01',
    items: [
      { feeHeadId: fh1.id, amount: 12000.00 }, // Tuition
      { feeHeadId: fh2.id, amount: 3000.00 }   // Admission
    ],
    lateFeeRule: {
      gracePeriodDays: 5,
      calculationType: 'FLAT',
      rateValue: 100.00,
      maxCap: 500.00
    },
    installmentSchedule: [
      { sequence: 1, name: 'Term 1', percentage: 60, dueDate: '2026-04-10' },
      { sequence: 2, name: 'Term 2', percentage: 40, dueDate: '2026-10-10' }
    ]
  }

  const resStruct = mockRes()
  await controller.createFeeStructure({
    user: principal,
    body: structurePayload
  }, resStruct, (err) => { throw err })

  const struct = resStruct.body.data
  console.log('Created structure:', struct.name, 'Status:', struct.status)

  // Activate it
  const activeStruct = await FeeStructure.findByPk(struct.id)
  await activeStruct.update({ status: 'ACTIVE' })

  // A. Duplicate structure
  const resDup = mockRes()
  await controller.duplicateFeeStructure({
    user: principal,
    params: { id: activeStruct.id }
  }, resDup, (err) => { throw err })

  console.log('Duplicate created successfully?', resDup.body.success, 'Name:', resDup.body.data?.name, 'Status:', resDup.body.data?.status)
  if (resDup.body.data.status !== 'DRAFT' || !resDup.body.data.name.includes('(Copy)')) {
    throw new Error('Duplicated structure is not a new Draft')
  }

  // B. Try to edit Active Structure -> should fail
  const resEditActiveFail = mockRes()
  await controller.updateFeeStructure({
    user: principal,
    params: { id: activeStruct.id },
    body: {
      name: 'Class 10 General Fee Revised Inline'
    }
  }, resEditActiveFail, (err) => { throw err })

  console.log('Active structure edit rejected?', resEditActiveFail.statusCode === 400)
  if (resEditActiveFail.body?.success) {
    throw new Error('Allowed editing of active fee structure')
  }

  // C. Explicitly create a new version draft (Version 2)
  const resVersion = mockRes()
  await controller.createStructureVersion({
    user: principal,
    params: { id: activeStruct.id }
  }, resVersion, (err) => { throw err })

  const versionedStruct = resVersion.body.data
  console.log('Versioned structure draft created successfully?', resVersion.body.success, 'Version:', versionedStruct?.version, 'Status:', versionedStruct?.status)
  if (versionedStruct.version !== 2 || versionedStruct.status !== 'DRAFT') {
    throw new Error('Explicit version creation failed')
  }

  // D. Edit the DRAFT structure
  const resEditDraft = mockRes()
  await controller.updateFeeStructure({
    user: principal,
    params: { id: versionedStruct.id },
    body: {
      name: 'Class 10 General Fee Revised',
      items: [
        { feeHeadId: fh1.id, amount: 15000.00 } // Edited amount
      ]
    }
  }, resEditDraft, (err) => { throw err })

  console.log('Draft structure updated successfully?', resEditDraft.body.success)
  if (!resEditDraft.body.success) {
    throw new Error('Failed to edit draft fee structure')
  }

  // E. Promote the draft structure to ACTIVE
  const resActivate = mockRes()
  await controller.updateFeeStructure({
    user: principal,
    params: { id: versionedStruct.id },
    body: {
      status: 'ACTIVE'
    }
  }, resActivate, (err) => { throw err })

  const activeV2 = resActivate.body.data
  console.log('Draft promoted to ACTIVE successfully?', resActivate.body.success, 'Status:', activeV2?.status)
  if (activeV2.status !== 'ACTIVE') {
    throw new Error('Failed to promote draft structure to ACTIVE')
  }

  // F. Try creating structure with negative amount -> should fail
  const resNeg = mockRes()
  await controller.createFeeStructure({
    user: principal,
    body: {
      ...structurePayload,
      items: [{ feeHeadId: fh1.id, amount: -100 }]
    }
  }, resNeg, (err) => { throw err })
  console.log('Negative amount validation rejected?', resNeg.statusCode === 400)
  if (resNeg.body?.success) throw new Error('Allowed negative fee amount')

  // G. Try creating structure with installment sum != 100% -> should fail
  const resPct = mockRes()
  await controller.createFeeStructure({
    user: principal,
    body: {
      ...structurePayload,
      installmentSchedule: [
        { sequence: 1, name: 'Term 1', percentage: 50, dueDate: '2026-04-10' },
        { sequence: 2, name: 'Term 2', percentage: 40, dueDate: '2026-10-10' }
      ]
    }
  }, resPct, (err) => { throw err })
  console.log('Installment percentage sum validation rejected?', resPct.statusCode === 400)
  if (resPct.body?.success) throw new Error('Allowed installment percentage sum != 100%')

  // =========================================================================
  // TEST 5: Class Assignment & Async Schedule Generation
  // =========================================================================
  console.log('\n--- Test 5: Class Assignment & Schedule Snapshot Generation ---')

  const resAssign = mockRes()
  await controller.createFeeAssignment({
    user: principal,
    body: {
      assignmentType: 'CLASS',
      classId: dummyClass.id,
      feeStructureId: activeV2.id,
      academicYearId: res1.body.data.id,
      remarks: 'Standard Class 10 fees assignment'
    }
  }, resAssign, (err) => { throw err })

  console.log('Class Assignment response success:', resAssign.body.success, 'Message:', resAssign.body.message)

  // Sleep 150ms to allow background microtask (setImmediate) schedule generator to execute
  console.log('Waiting for background schedule generator to complete...')
  await delay(250)

  // Query generated schedules for student
  const schedules = await StudentInstallmentSchedule.findAll({
    where: { studentFinancialAccountId: account.id },
    order: [['sequence', 'ASC']]
  })

  console.log('Generated schedule count:', schedules.length)
  schedules.forEach(s => {
    console.log(`- Seq: ${s.sequence}, Installment: ${s.installmentName}, Head: ${s.feeHeadName}, Expected Amount: ${s.plannedAmount}, Due: ${s.dueDate}, Version Snapshot: ${s.structureVersion}`)
  })

  // Assertions
  if (schedules.length !== 2) {
    throw new Error(`Expected 2 schedules (items * installments), got ${schedules.length}`)
  }
  // Term 1 (60%) Tuition (15000) = 9000
  // Term 2 (40%) Tuition (15000) = 6000
  if (parseFloat(schedules[0].plannedAmount) !== 9000.00 || parseFloat(schedules[1].plannedAmount) !== 6000.00) {
    throw new Error('Schedules calculated incorrect snapshot amounts')
  }

  // =========================================================================
  // TEST 6: Student Override & History Logs
  // =========================================================================
  console.log('\n--- Test 6: Student Override & History Logs ---')

  // Create alternative structure (e.g. Concession/Scholarship structure)
  const concessionStruct = await FeeStructure.create({
    schoolId,
    academicYearId: res1.body.data.id,
    name: 'Class 10 Scholarship Override',
    version: 1,
    effectiveFrom: '2026-04-01',
    installmentSchedule: [
      { sequence: 1, name: 'Single Payment', percentage: 100, dueDate: '2026-04-10' }
    ],
    status: 'ACTIVE',
    createdBy: userId
  })
  await FeeStructureItem.create({
    feeStructureId: concessionStruct.id,
    feeHeadId: fh1.id,
    amount: 5000.00, // Reduced tuition fee
    createdBy: userId
  })

  const resOverride = mockRes()
  await controller.createFeeAssignment({
    user: principal,
    body: {
      assignmentType: 'STUDENT',
      studentFinancialAccountId: account.id,
      feeStructureId: concessionStruct.id,
      academicYearId: res1.body.data.id,
      remarks: 'Student has a 50% scholarship concession'
    }
  }, resOverride, (err) => { throw err })

  console.log('Override Assignment response success:', resOverride.body.success, 'Msg:', resOverride.body.message)

  console.log('Waiting for background schedule generator...')
  await delay(250)

  // Verify that the class assignment was deactivated/closed for this student
  const classAssigns = await FeeAssignment.findAll({
    where: { studentFinancialAccountId: account.id, assignmentType: 'STUDENT' }
  })
  console.log('Active override count for student:', classAssigns.length, 'Status:', classAssigns[0]?.status)

  // Verify schedule recreation
  const newSchedules = await StudentInstallmentSchedule.findAll({
    where: { studentFinancialAccountId: account.id }
  })
  console.log('Recreated schedule count:', newSchedules.length)
  newSchedules.forEach(s => {
    console.log(`- Seq: ${s.sequence}, Installment: ${s.installmentName}, Head: ${s.feeHeadName}, Expected Amount: ${s.plannedAmount}, Version Snapshot: ${s.structureVersion}`)
  })
  if (newSchedules.length !== 1 || parseFloat(newSchedules[0].plannedAmount) !== 5000.00) {
    throw new Error('Student override schedules were not generated correctly')
  }

  // Verify student profile API details (Inherited vs Override)
  const resProfile = mockRes()
  await controller.getStudentStructure({
    user: principal,
    params: { studentId: student.id }
  }, resProfile, (err) => { throw err })

  console.log('Student structure override status:', resProfile.body.data?.isOverride)
  if (resProfile.body.data?.isOverride !== true) {
    throw new Error('Student profile API does not indicate active override status')
  }

  // Verify history record
  const history = resProfile.body.data?.history
  console.log('History entries count:', history?.length, 'Last action:', history?.[0]?.action, 'Reason:', history?.[0]?.reason)
  if (!history || history.length === 0 || history[0].action !== 'REPLACED') {
    throw new Error('Fee assignment history record was not written correctly')
  }

  // =========================================================================
  // TEST 7: Read REST APIs Validation
  // =========================================================================
  console.log('\n--- Test 7: Read REST APIs Validation ---')

  // A. Dashboard API
  const resDashboard = mockRes()
  await controller.getDashboard({ user: principal, query: { schoolId } }, resDashboard, (err) => { throw err })
  console.log('Dashboard API Response Success:', resDashboard.body.success)
  console.log('Dashboard Warnings List:', resDashboard.body.data?.warnings)
  if (!resDashboard.body.success || !Array.isArray(resDashboard.body.data?.warnings)) {
    throw new Error('Dashboard API returned incorrect response format')
  }

  // B. Structure Detail API
  const resStructDetail = mockRes()
  await controller.getStructureDetail({ user: principal, params: { id: activeV2.id } }, resStructDetail, (err) => { throw err })
  console.log('Structure Detail API Response Success:', resStructDetail.body.success)
  console.log('Structure Versions Count:', resStructDetail.body.data?.versions?.length)
  if (!resStructDetail.body.success || resStructDetail.body.data?.versions?.length !== 2) {
    throw new Error('Structure Detail API returned incorrect version count')
  }

  // C. Assignments List API
  const resAssignmentsList = mockRes()
  await controller.getAssignments({ user: principal, query: { status: 'ACTIVE' } }, resAssignmentsList, (err) => { throw err })
  console.log('Assignments List API Response Success:', resAssignmentsList.body.success)
  console.log('Active Assignments Count:', resAssignmentsList.body.data?.length)
  if (!resAssignmentsList.body.success || resAssignmentsList.body.data?.length === 0) {
    throw new Error('Assignments List API did not return active assignments')
  }

  // D. Student Accounts API
  const resStudentAccountDetail = mockRes()
  await controller.getStudentAccountDetail({ user: principal, params: { studentId: student.id } }, resStudentAccountDetail, (err) => { throw err })
  console.log('Student Accounts Detail API Response Success:', resStudentAccountDetail.body.success)
  console.log('Student Account Number:', resStudentAccountDetail.body.data?.account?.accountNumber)
  console.log('Schedules snapshot count:', resStudentAccountDetail.body.data?.schedules?.length)
  if (!resStudentAccountDetail.body.success || resStudentAccountDetail.body.data?.schedules?.length !== 1) {
    throw new Error('Student Accounts Detail API did not load account schedules correctly')
  }

  console.log('\n🎉 ALL PHASE 1 FEE MANAGEMENT VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉')
  process.exit(0)
}

runTests().catch(err => {
  console.error('\n❌ VERIFICATION TEST FAILED:', err)
  process.exit(1)
})
