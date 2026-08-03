const { connectDB, sequelize } = require('../config/db')
const {
  AcademicYear,
  FinancialSettings,
  FeeHead,
  FeeStructure,
  FeeStructureItem,
  StudentFinancialAccount,
  Class,
  Student,
  User,
  School,
  FeePayment,
  Receipt,
  ReceiptTemplate
} = require('../models')
const controller = require('../controllers/feeController')
const receiptPdfService = require('../services/receiptPdfService')
const receiptService = require('../services/receiptService')

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const mockRes = () => {
  const res = {}
  res.status = (code) => { res.statusCode = code; return res }
  res.json = (data) => { res.body = data; return res }
  return res
}

async function runTests() {
  console.log('🚀 Starting Phase 2B Receipt Management Verification Suite...')

  await connectDB()
  await sequelize.sync({ force: true })
  console.log('✅ Fresh database synced')

  const schoolId = 888
  const userId = 2001

  const school = await School.create({
    id: schoolId,
    name: 'Receipt Test Academy',
    city: 'Mumbai',
    state: 'Maharashtra',
    status: 'active'
  })

  const principal = await User.create({
    id: userId,
    name: 'Finance Officer',
    email: 'finance@sikshalaya.com',
    password: 'passwordhash',
    role: 'principal',
    schoolId
  })

  const activeYear = await AcademicYear.create({
    schoolId,
    name: '2026-27',
    startDate: '2026-04-01',
    endDate: '2027-03-31',
    status: 'ACTIVE'
  })

  await FinancialSettings.create({
    schoolId,
    academicYearId: activeYear.id,
    currencyCode: 'INR',
    dateFormat: 'YYYY-MM-DD',
    taxRate: 0.00
  })

  const testClass = await Class.create({
    schoolId,
    name: 'Grade 10',
    section: 'A',
    academicYear: '2026-27'
  })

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

  const fhTuition = await FeeHead.create({ schoolId, name: 'Tuition Fee', displayOrder: 1, createdBy: userId })
  
  const structure = await FeeStructure.create({
    schoolId,
    academicYearId: activeYear.id,
    name: 'Class 10 Fees Package',
    version: 1,
    status: 'ACTIVE',
    effectiveFrom: '2026-04-01'
  })
  await FeeStructureItem.create({ feeStructureId: structure.id, feeHeadId: fhTuition.id, amount: 10000.00 })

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

  console.log('Waiting for background schedule generator...')
  await delay(300)

  // =========================================================================
  // TEST 1: Payment Collection triggers Receipt Generation
  // =========================================================================
  console.log('\n--- Test 1: Payment Collection triggers Receipt Generation ---')
  const resCollect = mockRes()
  await controller.collectPayment({
    user: principal,
    body: {
      studentId: student.id,
      amount: 5000.00,
      paymentMethod: 'UPI',
      paymentSource: 'WEB_ADMIN',
      referenceNumber: 'REF-000001',
      remarks: 'First Term fee',
      paymentDate: '2026-06-01'
    }
  }, resCollect, (err) => { throw err })

  console.log('Collection Success:', resCollect.body.success)
  
  // Wait for the setImmediate receipt generator to finish
  console.log('Waiting for asynchronous PDF rendering engine...')
  await delay(1500) // Increase delay if pdf generation takes longer

  const receipts = await Receipt.findAll({ where: { schoolId } })
  console.log(`Generated receipts count: ${receipts.length}`)
  if (receipts.length !== 1) throw new Error('Receipt was not generated after payment.')
  
  const receipt = receipts[0]
  console.log(`Receipt Status: ${receipt.status}`)
  console.log(`Receipt Sequence Numbering: ${receipt.prefix}/${receipt.academicYearCode}/${String(receipt.sequenceNumber).padStart(6, '0')}`)
  
  if (receipt.status !== 'GENERATED' && receipt.status !== 'PENDING') {
    throw new Error('Receipt status is invalid.')
  }
  
  if (!receipt.receiptSnapshot) {
     throw new Error('Immutable JSON snapshot was not created on the receipt.')
  }

  // =========================================================================
  // TEST 2: Template Retrieval and Updating
  // =========================================================================
  console.log('\n--- Test 2: Receipt Template Updating ---')
  const resUpdateTpl = mockRes()
  await controller.updateReceiptTemplate({
    user: principal,
    body: {
      headerText: 'SIKSHALAYA PUBLIC SCHOOL',
      address: '123 Test Avenue, Mumbai',
      phone: '9876543210'
    }
  }, resUpdateTpl, (err) => { throw err })
  
  console.log('Update Template Success:', resUpdateTpl.body.success)
  const template = await ReceiptTemplate.findOne({ where: { schoolId } })
  if (template.phone !== '9876543210') throw new Error('Template phone number was not updated properly.')

  // =========================================================================
  // TEST 3: Receipt Voiding
  // =========================================================================
  console.log('\n--- Test 3: Receipt Voiding ---')
  const resVoid = mockRes()
  await controller.voidReceipt({
    user: principal,
    params: { id: receipt.id },
    body: { reason: 'Incorrect payment method recorded' }
  }, resVoid, (err) => { throw err })

  console.log('Voiding Success:', resVoid.body.success)
  const voidedReceipt = await Receipt.findByPk(receipt.id)
  if (voidedReceipt.status !== 'VOID') throw new Error('Receipt status did not change to VOID.')
  if (voidedReceipt.replacementReason !== 'Incorrect payment method recorded') throw new Error('Void reason was not logged.')

  console.log('\n🎉 ALL PHASE 2B RECEIPT MANAGEMENT VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉\n')
  process.exit(0)
}

runTests().catch(err => {
  console.error('\n❌ VERIFICATION TEST SUITE FAILED WITH ERROR:', err.message)
  console.error(err)
  process.exit(1)
})
