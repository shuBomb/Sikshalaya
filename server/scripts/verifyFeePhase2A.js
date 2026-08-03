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
  School,
  StudentFeeLedger,
  FeePayment,
  FeePaymentAllocation,
  FeeConcession
} = require('../models')

const feeLedgerService = require('../services/feeLedgerService')
const feeAllocationService = require('../services/feeAllocationService')
const controller = require('../controllers/feeController')

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const mockRes = () => {
  const res = {}
  res.status = (code) => { res.statusCode = code; return res }
  res.json = (data) => { res.body = data; return res }
  return res
}

async function runTests() {
  console.log('🚀 Starting Phase 2A Finance Engine & Payment Collection Verification Suite...')

  // 1. Connect and Sync Database
  await connectDB()
  await sequelize.sync({ force: true }) // Fresh sync for verification suite
  console.log('✅ Fresh database synced')

  const schoolId = 888
  const userId = 2001

  // Create school
  const school = await School.create({
    id: schoolId,
    name: 'Finance Test Academy',
    city: 'Mumbai',
    state: 'Maharashtra',
    status: 'active'
  })
  console.log('✅ Created School')

  // Create User
  const principal = await User.create({
    id: userId,
    name: 'Finance Officer',
    email: 'finance@sikshalaya.com',
    password: 'passwordhash',
    role: 'principal',
    schoolId
  })
  console.log('✅ Created User (Principal)')

  // Create Academic Year
  const activeYear = await AcademicYear.create({
    schoolId,
    name: '2026-27',
    startDate: '2026-04-01',
    endDate: '2027-03-31',
    status: 'ACTIVE'
  })
  console.log('✅ Created Active Academic Year')

  // Create Financial Settings
  await FinancialSettings.create({
    schoolId,
    academicYearId: activeYear.id,
    currencyCode: 'INR',
    dateFormat: 'YYYY-MM-DD',
    taxRate: 0.00
  })
  console.log('✅ Created Financial Settings')

  // Create Class
  const testClass = await Class.create({
    schoolId,
    name: 'Grade 10',
    section: 'A',
    academicYear: '2026-27'
  })
  console.log('✅ Created Class')

  // Create Student via studentProvisioningService to auto-create StudentFinancialAccount
  const { provisionStudent } = require('../services/studentProvisioningService')
  const student = await sequelize.transaction(async (t) => {
    return await provisionStudent({
      name: 'Devashish Kumar',
      admissionNo: 'ADM-2026-001',
      classId: testClass.id,
      guardianPhone: '+919876543210',
      guardianName: 'Guardian Kumar',
      guardianEmail: 'guardian@test.com',
      guardianRelation: 'Father'
    }, { schoolId, transaction: t })
  })

  const account = await StudentFinancialAccount.findOne({ where: { studentId: student.id } })
  console.log(`✅ Provisioned Student and StudentFinancialAccount (${account.accountNumber})`)

  // =========================================================================
  // SETUP FEE HEADS & STRUCTURE
  // =========================================================================
  const fhTuition = await FeeHead.create({ schoolId, name: 'Tuition Fee', displayOrder: 1, createdBy: userId })
  const fhAdmission = await FeeHead.create({ schoolId, name: 'Admission Fee', displayOrder: 2, createdBy: userId })
  console.log('✅ Created Fee Heads (Tuition, Admission)')

  // Create Structure
  const structure = await FeeStructure.create({
    schoolId,
    academicYearId: activeYear.id,
    name: 'Class 10 Fees Package',
    version: 1,
    status: 'ACTIVE',
    effectiveFrom: '2026-04-01'
  })

  await FeeStructureItem.create({ feeStructureId: structure.id, feeHeadId: fhTuition.id, amount: 10000.00 })
  await FeeStructureItem.create({ feeStructureId: structure.id, feeHeadId: fhAdmission.id, amount: 5000.00 })

  // Installment schedule
  const rule = await LateFeeRule.create({
    schoolId,
    feeStructureId: structure.id,
    gracePeriodDays: 5,
    calculationType: 'FLAT',
    rateValue: 0.00,
    maxCap: 0.00
  })

  // 60% due Term 1, 40% due Term 2
  const schedulePayload = [
    { sequence: 1, name: 'Term 1', percentage: 60, dueDate: '2026-04-10' },
    { sequence: 2, name: 'Term 2', percentage: 40, dueDate: '2026-10-10' }
  ]

  // Setup relations
  const { StudentInstallmentSchedule: InstallmentBuilder } = require('../models')

  // Create Class Assignment
  const resAssign = mockRes()
  await controller.createFeeAssignment({
    user: principal,
    body: {
      assignmentType: 'CLASS',
      classId: testClass.id,
      feeStructureId: structure.id,
      academicYearId: activeYear.id,
      remarks: 'Grade 10 Baseline Fees'
    }
  }, resAssign, (err) => { throw err })

  console.log('✅ Class Assignment response:', resAssign.body.success)

  // Wait for background schedule generator
  console.log('Waiting for background schedule generator microtasks...')
  await delay(300)

  // Query schedules
  const schedules = await StudentInstallmentSchedule.findAll({
    where: { studentFinancialAccountId: account.id },
    order: [['sequence', 'ASC']]
  })
  console.log(`Generated installment schedules count: ${schedules.length}`)
  if (schedules.length !== 2) throw new Error('Expected exactly 2 installment schedules generated.')

  // Tuition 10000 + Admission 5000 = 15000
  // Term 1: 60% of 15000 = 9000
  // Term 2: 40% of 15000 = 6000
  schedules.forEach(s => {
    console.log(`  - Seq ${s.sequence}: ${s.installmentName} (Head: ${s.feeHeadName}) - Planned: ₹${s.plannedAmount}, Due: ${s.dueDate}`)
  })

  // Recalculate Ledger first time
  let ledger = await feeLedgerService.recalculateNow(account.id, activeYear.id)
  console.log(`Initial Ledger State - Total Charges: ₹${ledger.totalCharges}, Outstanding: ₹${ledger.totalOutstanding}`)
  if (parseFloat(ledger.totalOutstanding) !== 15000.00) throw new Error('Initial outstanding amount mismatch')

  // =========================================================================
  // TEST 1: Payment Preview Allocation
  // =========================================================================
  console.log('\n--- Test 1: Payment Preview Allocation (FIFO) ---')
  const resPreview = mockRes()
  await controller.previewPayment({
    user: principal,
    body: { studentId: student.id, amount: 5000.00 }
  }, resPreview, (err) => { throw err })

  console.log('Preview Response success:', resPreview.body.success)
  const allocs = resPreview.body.data.allocations
  console.log('Preview Allocations:', allocs)
  if (allocs.length !== 1 || allocs[0].installmentName !== 'Annual' || allocs[0].allocatedAmount !== 5000.00) {
    throw new Error('FIFO preview allocation mismatch for ₹5000')
  }

  // =========================================================================
  // TEST 2: Record Payment Collection (First Payment ₹5000)
  // =========================================================================
  console.log('\n--- Test 2: Record Payment Collection (First Payment ₹5000) ---')
  const resCollect1 = mockRes()
  await controller.collectPayment({
    user: principal,
    body: {
      studentId: student.id,
      amount: 5000.00,
      paymentMethod: 'UPI',
      paymentSource: 'WEB_ADMIN',
      referenceNumber: 'REF-000001',
      remarks: 'First Term partial fee',
      paymentDate: '2026-06-01'
    }
  }, resCollect1, (err) => { throw err })

  console.log('Collection 1 Success:', resCollect1.body.success)
  ledger = await StudentFeeLedger.findOne({ where: { studentFinancialAccountId: account.id, academicYearId: activeYear.id } })
  console.log(`Ledger State after ₹5000 payment - Paid: ₹${ledger.totalPaid}, Outstanding: ₹${ledger.totalOutstanding}`)
  if (parseFloat(ledger.totalPaid) !== 5000.00 || parseFloat(ledger.totalOutstanding) !== 10000.00) {
    throw new Error('Ledger state values did not update correctly after payment 1')
  }

  // =========================================================================
  // TEST 3: Duplicate Reference Number Block
  // =========================================================================
  console.log('\n--- Test 3: Duplicate Reference Number Validation ---')
  const resCollectDup = mockRes()
  await controller.collectPayment({
    user: principal,
    body: {
      studentId: student.id,
      amount: 1000.00,
      paymentMethod: 'UPI',
      paymentSource: 'WEB_ADMIN',
      referenceNumber: 'REF-000001', // Same ref
      paymentDate: '2026-06-02'
    }
  }, resCollectDup, (err) => { throw err })

  console.log('Duplicate reference blocked correctly?', resCollectDup.statusCode === 400, 'Msg:', resCollectDup.body.message)
  if (resCollectDup.body.success) throw new Error('Allowed duplicate payment reference')

  // =========================================================================
  // TEST 4: Concessions (Sibling Discount 10% on total charges)
  // =========================================================================
  console.log('\n--- Test 4: Concessions (Sibling Discount 10%) ---')
  const resConcession = mockRes()
  await controller.createConcession({
    user: principal,
    body: {
      studentId: student.id,
      concessionType: 'SIBLING',
      percentage: 10,
      remarks: 'Sibling Discount 10% on Class 10 fees package'
    }
  }, resConcession, (err) => { throw err })

  console.log('Concession success:', resConcession.body.success)
  const concession = resConcession.body.data
  console.log(`Concession calculated discount amount: ₹${concession.calculatedAmount}`)
  if (parseFloat(concession.calculatedAmount) !== 1500.00) throw new Error('Percentage discount calculation failed')

  ledger = await StudentFeeLedger.findOne({ where: { studentFinancialAccountId: account.id, academicYearId: activeYear.id } })
  console.log(`Ledger State after concession - Total Discount: ₹${ledger.totalDiscount}, Outstanding: ₹${ledger.totalOutstanding}`)
  if (parseFloat(ledger.totalDiscount) !== 1500.00 || parseFloat(ledger.totalOutstanding) !== 8500.00) {
    throw new Error('Ledger outstanding did not reduce correctly after concession')
  }

  // =========================================================================
  // TEST 5: Overpayment Block
  // =========================================================================
  console.log('\n--- Test 5: Overpayment Prevention Block ---')
  const resCollectOver = mockRes()
  await controller.collectPayment({
    user: principal,
    body: {
      studentId: student.id,
      amount: 10000.00, // Remaining is 8500.00
      paymentMethod: 'CASH',
      paymentSource: 'WEB_ADMIN',
      paymentDate: '2026-06-10'
    }
  }, resCollectOver, (err) => { throw err })

  console.log('Overpayment blocked correctly?', resCollectOver.statusCode === 400, 'Msg:', resCollectOver.body.message)
  if (resCollectOver.body.success) throw new Error('Allowed overpayment exceeding total outstanding balance')

  // =========================================================================
  // TEST 6: Payment Collection (Second Payment ₹6000)
  // =========================================================================
  console.log('\n--- Test 6: Record Payment Collection (Second Payment ₹6000) ---')
  const resCollect2 = mockRes()
  await controller.collectPayment({
    user: principal,
    body: {
      studentId: student.id,
      amount: 6000.00,
      paymentMethod: 'CASH',
      paymentSource: 'WEB_ADMIN',
      referenceNumber: 'REF-000002',
      paymentDate: '2026-06-15'
    }
  }, resCollect2, (err) => { throw err })

  console.log('Collection 2 Success:', resCollect2.body.success)
  ledger = await StudentFeeLedger.findOne({ where: { studentFinancialAccountId: account.id, academicYearId: activeYear.id } })
  console.log(`Ledger State after Payment 2 - Paid: ₹${ledger.totalPaid}, Outstanding: ₹${ledger.totalOutstanding}`)
  if (parseFloat(ledger.totalPaid) !== 11000.00 || parseFloat(ledger.totalOutstanding) !== 2500.00) {
    throw new Error('Ledger state values did not update correctly after payment 2')
  }

  // =========================================================================
  // TEST 7: Inactive Student Block
  // =========================================================================
  console.log('\n--- Test 7: Inactive Student Block ---')
  await student.update({ isActive: false })
  console.log('Set student status to inactive.')

  const resCollectInactive = mockRes()
  await controller.collectPayment({
    user: principal,
    body: {
      studentId: student.id,
      amount: 1000.00,
      paymentMethod: 'CASH',
      paymentSource: 'WEB_ADMIN',
      paymentDate: '2026-06-20'
    }
  }, resCollectInactive, (err) => { throw err })

  console.log('Inactive student blocked correctly?', resCollectInactive.statusCode === 400, 'Msg:', resCollectInactive.body.message)
  if (resCollectInactive.body.success) throw new Error('Allowed payment collection for an inactive student')

  // Restore student
  await student.update({ isActive: true })

  // =========================================================================
  // TEST 8: Suspended School Block
  // =========================================================================
  console.log('\n--- Test 8: Suspended School Block ---')
  await school.update({ status: 'suspended' })
  console.log('Set school status to suspended.')

  const resCollectSusp = mockRes()
  await controller.collectPayment({
    user: principal,
    body: {
      studentId: student.id,
      amount: 1000.00,
      paymentMethod: 'CASH',
      paymentSource: 'WEB_ADMIN',
      paymentDate: '2026-06-20'
    }
  }, resCollectSusp, (err) => { throw err })

  console.log('Suspended school blocked correctly?', resCollectSusp.statusCode === 400, 'Msg:', resCollectSusp.body.message)
  if (resCollectSusp.body.success) throw new Error('Allowed payment collection for a suspended school')

  // Restore school
  await school.update({ status: 'active' })

  // =========================================================================
  // TEST 9: Finance Dashboard API Endpoint
  // =========================================================================
  console.log('\n--- Test 9: Finance Dashboard API Endpoint ---')
  const resDashboard = mockRes()
  await controller.getFinanceDashboard({
    user: principal
  }, resDashboard, (err) => { throw err })

  console.log('Dashboard response success:', resDashboard.body.success)
  console.log('Dashboard Metrics Data:', resDashboard.body.data)
  if (resDashboard.body.data.todayCollection === undefined || resDashboard.body.data.outstandingAmount === undefined) {
    throw new Error('Finance Dashboard response is missing key operational metrics fields')
  }

  console.log('\n🎉 ALL PHASE 2A FINANCE ENGINE VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉\n')
  process.exit(0)
}

runTests().catch(err => {
  console.error('\n❌ VERIFICATION TEST SUITE FAILED WITH ERROR:', err.message)
  console.error(err)
  process.exit(1)
})
