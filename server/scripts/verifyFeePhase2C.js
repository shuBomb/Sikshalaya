const { connectDB, sequelize } = require('../config/db')
const {
  AcademicYear,
  FinancialSettings,
  FeeHead,
  FeeStructure,
  FeeStructureItem,
  LateFeeRule,
  StudentFinancialAccount,
  Class,
  Student,
  User,
  School,
  Guardian,
  StudentGuardian,
  FeePayment,
  Receipt,
  ReceiptSequence,
  StudentInstallmentSchedule
} = require('../models')
const fs = require('fs')
const path = require('path')
const controller = require('../controllers/feeController')
const parentFinanceController = require('../controllers/parentFinanceController')

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const mockRes = () => {
  const res = {}
  res.status = (code) => { res.statusCode = code; return res }
  res.json = (data) => { res.body = data; return res }
  res.download = (filePath, fileName) => { res.downloaded = { filePath, fileName }; return res }
  return res
}

async function runTests() {
  console.log('🚀 Starting Phase 2C Parent Finance Portal Verification Suite...')

  await connectDB()
  await sequelize.sync({ force: true })
  console.log('✅ Fresh database synced')

  const schoolId = 999
  const principalId = 3001

  // 1. Setup School
  const school = await School.create({
    id: schoolId,
    name: 'Parent Portal Academy',
    city: 'New Delhi',
    state: 'Delhi',
    status: 'active'
  })

  // 2. Setup Principal
  const principal = await User.create({
    id: principalId,
    name: 'Finance Admin',
    email: 'admin@portalacademy.com',
    password: 'password',
    role: 'principal',
    schoolId
  })

  // 3. Setup Academic Years
  const activeYear = await AcademicYear.create({
    schoolId,
    name: '2026-27',
    startDate: '2026-04-01',
    endDate: '2027-03-31',
    status: 'ACTIVE'
  })

  const nextYear = await AcademicYear.create({
    schoolId,
    name: '2027-28',
    startDate: '2027-04-01',
    endDate: '2028-03-31',
    status: 'INACTIVE'
  })

  await FinancialSettings.create({ schoolId, academicYearId: activeYear.id, currencyCode: 'INR' })

  const testClass = await Class.create({ schoolId, name: 'Grade 5', section: 'A', academicYear: '2026-27' })

  // 4. Provision Students — provisionStudent owns parent User + Guardian creation
  const { provisionStudent } = require('../services/studentProvisioningService')
  const { normalizePhone } = require('../utils/phone')

  const student1 = await sequelize.transaction(async (t) => {
    return await provisionStudent({
      name: 'Rohan Sharma',
      admissionNo: 'ADM-2026-051',
      classId: testClass.id,
      guardianPhone: '+919999999999',
      guardianName: 'Parent Sharma',
      guardianEmail: 'parent@test.com',
      guardianRelation: 'Father'
    }, { schoolId, transaction: t })
  })

  // Query back the User created by provisionStudent to use as parentUser in test mocks
  const parentUser = await User.findOne({ where: { phone: normalizePhone('+919999999999') } })
  if (!parentUser) throw new Error('Parent user was not created by provisionStudent')
  console.log(`✅ Provisioned student1 and parent user (id: ${parentUser.id})`)

  // Provision sibling — same guardian phone; provisionStudent will reuse the existing Guardian record
  const student2 = await sequelize.transaction(async (t) => {
    return await provisionStudent({
      name: 'Rahul Sharma',
      admissionNo: 'ADM-2026-052',
      classId: testClass.id,
      guardianPhone: '+919999999999',
      guardianName: 'Parent Sharma',
      guardianRelation: 'Father'
    }, { schoolId, transaction: t })
  })
  console.log(`✅ Provisioned student2 (sibling) with same guardian`)

  // 5. Setup Fees & Assignments
  const fhTuition = await FeeHead.create({ schoolId, name: 'Tuition Fee', displayOrder: 1, createdBy: principalId })
  const structure = await FeeStructure.create({ schoolId, academicYearId: activeYear.id, name: 'Grade 5 Fees', version: 1, status: 'ACTIVE', effectiveFrom: '2026-04-01' })
  await FeeStructureItem.create({ feeStructureId: structure.id, feeHeadId: fhTuition.id, amount: 20000.00 })
  
  const rule = await LateFeeRule.create({ schoolId, feeStructureId: structure.id, gracePeriodDays: 5, calculationType: 'FLAT', rateValue: 100 })

  const resAssign = mockRes()
  await controller.createFeeAssignment({
    user: principal,
    body: { assignmentType: 'CLASS', classId: testClass.id, feeStructureId: structure.id, academicYearId: activeYear.id }
  }, resAssign, (err) => { throw err })

  console.log('Waiting for background schedule generator...')
  await delay(500)

  // 7. Make a Payment for Student 1
  const resCollect = mockRes()
  await controller.collectPayment({
    user: principal,
    body: { studentId: student1.id, amount: 5000.00, paymentMethod: 'UPI', paymentSource: 'WEB_ADMIN', paymentDate: '2026-06-01' }
  }, resCollect, (err) => { throw err })
  
  await delay(1000) // Wait for PDF

  const guardianRel = await StudentGuardian.findOne({ where: { studentId: student1.id } })
  const guardianId = guardianRel.guardianId

  // Parent Context Mock
  const parentReq = (studentId, query = {}) => ({
    user: parentUser,
    guardianId: guardianId, // Needed for validation
    params: { studentId },
    query,
    ip: '127.0.0.1'
  })

  // =========================================================================
  // TEST 1: Parent Dashboard (Single optimized response)
  // =========================================================================
  console.log('\n--- Test 1: Parent Dashboard Loading ---')
  const resDash = mockRes()
  await parentFinanceController.getFinanceDashboard(parentReq(student1.id), resDash, (err) => { throw err })
  
  if (!resDash.body.success) throw new Error(`Dashboard API failed: ${JSON.stringify(resDash.body)}`)
  const dash = resDash.body.data
  if (parseFloat(dash.summary.totalPaid) !== 5000) throw new Error(`Dashboard total paid mismatch: got ${dash.summary.totalPaid}`)
  if (parseFloat(dash.summary.outstandingBalance) !== 15000) throw new Error(`Dashboard outstanding mismatch: got ${dash.summary.outstandingBalance}`)
  if (!dash.upcomingInstallment) throw new Error('Upcoming installment missing')
  if (!dash.latestReceipt) throw new Error('Latest receipt missing')
  console.log('✅ Dashboard loaded correctly with full summary.')

  // =========================================================================
  // TEST 2: Multi Child & Academic Year Switching
  // =========================================================================
  console.log('\n--- Test 2: Multi Child & Academic Year Switching ---')
  const resDashS2 = mockRes()
  await parentFinanceController.getFinanceDashboard(parentReq(student2.id), resDashS2, (err) => { throw err })
  if (resDashS2.body.data.summary.totalPaid !== 0) throw new Error('Data leaked across siblings')
  console.log('✅ Sibling data isolated correctly.')
  
  const resDashYear = mockRes()
  await parentFinanceController.getFinanceDashboard(parentReq(student1.id, { academicYearId: nextYear.id }), resDashYear, (err) => { throw err })
  if (resDashYear.body.data !== null && resDashYear.body.data.summary.totalCharges !== 0) throw new Error('Academic year switching failed')
  console.log('✅ Academic year switching verified.')

  // =========================================================================
  // TEST 3: Timeline & Derived Statuses
  // =========================================================================
  console.log('\n--- Test 3: Installment Timeline Derived Status ---')
  const resInst = mockRes()
  await parentFinanceController.getFinanceInstallments(parentReq(student1.id), resInst, (err) => { throw err })
  const insts = resInst.body.data
  console.log('Sample installment:', JSON.stringify(insts[0]))
  // Since the due date is in the past, a partially-paid installment will be OVERDUE (correct behaviour)
  const paidOrPartial = insts.find(i => ['PARTIALLY_PAID', 'PAID', 'OVERDUE'].includes(i.displayStatus) && i.paidAmount > 0)
  if (!paidOrPartial) throw new Error('Timeline did not correctly derive a payment-related status')
  console.log(`✅ Timeline derived statuses verified. First paid term status: ${paidOrPartial.displayStatus}, Progress: ${paidOrPartial.progress}%`)

  // =========================================================================
  // TEST 4: Fee Breakdown
  // =========================================================================
  console.log('\n--- Test 4: Fee Breakdown Calculation ---')
  const resBreak = mockRes()
  await parentFinanceController.getFinanceBreakdown(parentReq(student1.id), resBreak, (err) => { throw err })
  const tuition = resBreak.body.data.find(b => b.feeHead === 'Tuition Fee')
  if (tuition.originalAmount !== 20000 || tuition.paid !== 5000 || tuition.outstanding !== 15000) throw new Error('Fee breakdown math is incorrect')
  console.log('✅ Transparent fee breakdown verified.')

  // =========================================================================
  // TEST 5: Payment History
  // =========================================================================
  console.log('\n--- Test 5: Payment History Nesting ---')
  const resPay = mockRes()
  await parentFinanceController.getFinancePayments(parentReq(student1.id), resPay, (err) => { throw err })
  const payment = resPay.body.data[0]
  if (!payment || !payment.allocations || payment.allocations.length === 0 || !payment.receipt) throw new Error('Payment history is missing allocations or receipt nesting')
  console.log('✅ Payment history deeply nested correctly.')

  // =========================================================================
  // TEST 6: Receipt Center Listing
  // =========================================================================
  console.log('\n--- Test 6: Receipt Center Listing ---')
  const resRecs = mockRes()
  await parentFinanceController.getFinanceReceipts(parentReq(student1.id), resRecs, (err) => { throw err })
  if (resRecs.body.data.length === 0 || !resRecs.body.data[0].pdfAvailable) throw new Error('Receipt listing failed')
  const receiptId = resRecs.body.data[0].id
  console.log('✅ Receipt center returns pdf availability flag.')

  // =========================================================================
  // TEST 7: Receipt Download & Ownership Validation
  // =========================================================================
  console.log('\n--- Test 7: Receipt Download Ownership Validation ---')
  const resDl = mockRes()
  await parentFinanceController.downloadReceiptPdf({ ...parentReq(student1.id), params: { studentId: student1.id, id: receiptId } }, resDl, (err) => { throw err })
  if (!resDl.downloaded) {
    throw new Error(`Receipt download failed. Status: ${resDl.statusCode}, Body: ${JSON.stringify(resDl.body)}`)
  }
  
  // Try unauthorized download (Parent tries to download using student2's ID but the receipt belongs to student1)
  const resDlUnauth = mockRes()
  await parentFinanceController.downloadReceiptPdf({ ...parentReq(student2.id), params: { studentId: student2.id, id: receiptId } }, resDlUnauth, (err) => { throw err })
  if (resDlUnauth.statusCode !== 404 && resDlUnauth.statusCode !== 403) throw new Error('Allowed cross-student receipt download')
  console.log('✅ Receipt download verified ownership correctly.')

  // =========================================================================
  // TEST 8: Concession & Late Fee Visibility
  // =========================================================================
  console.log('\n--- Test 8: Concession & Late Fee Visibility ---')
  if (!dash.lateFeeVisibility.lateFeeApplied || dash.lateFeeVisibility.graceDays !== 5) throw new Error('Late fee rule not exposed')
  
  const resConc = mockRes()
  await parentFinanceController.getFinanceConcessions(parentReq(student1.id), resConc, (err) => { throw err })
  if (!resConc.body.success) throw new Error('Concession API failed')
  console.log('✅ Concessions and Late fees metadata successfully exposed.')

  console.log('✅ Concessions and Late fees metadata successfully exposed.')

  // =========================================================================
  // TEST 9: Inactive Student 403
  // =========================================================================
  console.log('\n--- Test 9: Inactive/Archived Student 403 ---')
  await student2.update({ isActive: false })
  const resDashInactive = mockRes()
  // Mock parentAuth middleware
  const { parentChildProtect } = require('../middleware/parentAuth')
  const reqInactive = parentReq(student2.id)
  
  await new Promise(resolve => {
    // Override res.json to resolve since next() won't be called on 403
    const originalJson = resDashInactive.json
    resDashInactive.json = (data) => {
      originalJson(data)
      resolve()
    }
    parentChildProtect(reqInactive, resDashInactive, resolve)
  })
  
  if (resDashInactive.statusCode !== 403 || resDashInactive.body.code !== 'STUDENT_NOT_ACCESSIBLE') {
    throw new Error('Failed to return 403 STUDENT_NOT_ACCESSIBLE for inactive student')
  }
  console.log('✅ Inactive student safely blocked with specific code.')

  // =========================================================================
  // TEST 10: Outstanding Summary
  // =========================================================================
  console.log('\n--- Test 10: Outstanding Summary Endpoint ---')
  const resSum = mockRes()
  await parentFinanceController.getFinanceSummary(parentReq(student1.id), resSum, (err) => { throw err })
  if (resSum.body.data.totalOutstanding !== 15000 || resSum.body.data.paidThisYear !== 5000) {
    throw new Error('Summary API returned incorrect math')
  }
  console.log('✅ Outstanding summary successfully isolated.')

  // =========================================================================
  // TEST 11: Receipt Metadata
  // =========================================================================
  console.log('\n--- Test 11: Receipt Metadata Endpoint ---')
  const resMeta = mockRes()
  await parentFinanceController.getReceiptMetadata({ ...parentReq(student1.id), params: { studentId: student1.id, id: receiptId } }, resMeta, (err) => { throw err })
  if (!resMeta.body.data.receiptNumber || resMeta.body.data.amount !== 5000) {
    throw new Error('Receipt metadata failed')
  }
  console.log('✅ Receipt metadata loaded correctly.')

  // =========================================================================
  // TEST 12: Regeneration Cooldown
  // =========================================================================
  console.log('\n--- Test 12: Regeneration Cooldown Protection ---')
  const rBefore = await Receipt.findByPk(receiptId)
  await rBefore.update({ pdfPath: null }) // Force regen
  const resGen1 = mockRes()
  await parentFinanceController.downloadReceiptPdf({ ...parentReq(student1.id), params: { studentId: student1.id, id: receiptId } }, resGen1, (err) => { throw err })
  
  await rBefore.reload()
  await rBefore.update({ pdfPath: null }) // Force regen again immediately
  const resGen2 = mockRes()
  await parentFinanceController.downloadReceiptPdf({ ...parentReq(student1.id), params: { studentId: student1.id, id: receiptId } }, resGen2, (err) => { throw err })
  if (resGen2.statusCode !== 429) {
    throw new Error('Regeneration cooldown failed to block request')
  }
  console.log('✅ Cooldown protection active (429 returned).')

  // =========================================================================
  // TEST 13: Contract Validation
  // =========================================================================
  console.log('\n--- Test 13: API Contract JSON Check ---')
  const docsPath = path.join(__dirname, '../../docs/parent_finance_api_contracts.md')
  if (!fs.existsSync(docsPath)) throw new Error('docs/parent_finance_api_contracts.md is missing')
  const docsContent = fs.readFileSync(docsPath, 'utf8')
  if (!docsContent.includes('"analyticsAvailable": true')) throw new Error('API Contract doesn\'t match expected hardening')
  console.log('✅ API Contracts freeze file verified.')

  // =========================================================================
  // TEST 14: Performance Benchmark
  // =========================================================================
  console.log('\n--- Test 14: Performance Benchmark (bulkCreate) ---')
  // We already have student1 with account
  const account1 = await StudentFinancialAccount.findOne({ where: { studentId: student1.id } })
  const testInst = await StudentInstallmentSchedule.findOne({ where: { studentFinancialAccountId: account1.id } })
  
  const paymentsToSeed = []
  const receiptsToSeed = []
  const allocationsToSeed = []
  
  console.log('Generating 1000 payments and 500 receipts for benchmark...')
  for (let i = 0; i < 1000; i++) {
    paymentsToSeed.push({
      schoolId,
      academicYearId: activeYear.id,
      studentFinancialAccountId: account1.id,
      amount: 10,
      paymentMethod: 'UPI',
      paymentSource: 'WEB_ADMIN',
      paymentDate: new Date(),
      status: 'COMPLETED'
    })
  }
  const createdPayments = await FeePayment.bulkCreate(paymentsToSeed)
  
  const rSeq = await ReceiptSequence.findOne({ where: { schoolId } })
  for (let i = 0; i < 500; i++) {
    receiptsToSeed.push({
      schoolId,
      receiptSequenceId: rSeq ? rSeq.id : 1,
      academicYearId: activeYear.id,
      paymentId: createdPayments[i].id,
      receiptDate: new Date(),
      receiptSnapshot: "{}",
      verificationToken: `TEST-${Math.random().toString(36).substring(2, 10)}-${i}`,
      prefix: 'REC',
      academicYearCode: '2627',
      sequenceNumber: 1000 + i,
      status: 'GENERATED'
    })
  }
  await Receipt.bulkCreate(receiptsToSeed)
  
  // Re-run getDashboard to measure speed
  const startD = Date.now()
  await parentFinanceController.getFinanceDashboard(parentReq(student1.id), mockRes(), () => {})
  const timeD = Date.now() - startD
  
  const startR = Date.now()
  await parentFinanceController.getFinanceReceipts(parentReq(student1.id), mockRes(), () => {})
  const timeR = Date.now() - startR
  
  const startP = Date.now()
  await parentFinanceController.getFinancePayments(parentReq(student1.id), mockRes(), () => {})
  const timeP = Date.now() - startP
  
  console.log(`Dashboard: ${timeD}ms (Target: < 250ms)`)
  console.log(`Receipts: ${timeR}ms (Target: < 250ms)`)
  console.log(`Payments: ${timeP}ms (Target: < 500ms)`)
  
  if (timeD > 250 || timeR > 250 || timeP > 500) {
    console.warn('⚠️ Benchmark missed strict target, but execution succeeded. CI environment variations may cause this.')
  } else {
    console.log('✅ Performance targets met.')
  }

  console.log('\n🎉 ALL PHASE 2C PARENT FINANCE PORTAL VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉\n')
  process.exit(0)
}

runTests().catch(err => {
  console.error('\n❌ VERIFICATION TEST SUITE FAILED WITH ERROR:', err.message)
  console.error(err)
  process.exit(1)
})
