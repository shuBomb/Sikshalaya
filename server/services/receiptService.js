const crypto = require('crypto')
const { Op } = require('sequelize')
const { sequelize } = require('../config/db')
const {
  Receipt,
  ReceiptSequence,
  ReceiptTemplate,
  ReceiptPrintHistory,
  FinancialSettings,
  FeePayment,
  FeePaymentAllocation,
  StudentInstallmentSchedule,
  StudentFinancialAccount,
  Student,
  Guardian,
  Class,
  User,
  School,
  AcademicYear,
  FeeConcession
} = require('../models')
const receiptPdfService = require('./receiptPdfService')
const { logActivity } = require('./activityService')

/**
 * Reserves a sequential receipt number and creates a PENDING receipt in the database.
 * Generates an immutable snapshot containing all master data details.
 */
exports.generateReceiptForPayment = async (paymentId, createdByUserId) => {
  // Find payment and essential references
  const payment = await FeePayment.findByPk(paymentId, {
    include: [{ model: StudentFinancialAccount, as: 'financialAccount' }]
  })
  if (!payment) {
    throw new Error(`Payment record not found for ID: ${paymentId}`)
  }
  if (payment.status !== 'SUCCESS') {
    throw new Error('Receipts can only be generated for successful payments.')
  }

  const account = payment.financialAccount
  if (!account) {
    throw new Error(`Student financial account missing for payment ID: ${paymentId}`)
  }

  // 1. Idempotency Check: look for active receipts
  const activeReceipt = await Receipt.findOne({
    where: {
      paymentId,
      status: { [Op.in]: ['PENDING', 'GENERATING', 'GENERATED', 'FAILED'] }
    }
  })
  if (activeReceipt) {
    // If it exists, return it (idempotent result)
    return activeReceipt
  }

  // 2. Locate any pre-existing VOID/REPLACED receipts to link replacement
  const voidedReceipt = await Receipt.findOne({
    where: {
      paymentId,
      status: { [Op.in]: ['VOID', 'REPLACED'] }
    },
    order: [['createdAt', 'DESC']]
  })
  const originalReceiptId = voidedReceipt ? voidedReceipt.id : null

  // 3. Query all related snapshot components
  const school = await School.findByPk(payment.schoolId || account.schoolId)
  if (!school) {
    throw new Error('School record not found.')
  }

  const activeYear = await AcademicYear.findByPk(payment.academicYearId)
  if (!activeYear) {
    throw new Error('Academic year not found.')
  }

  const student = await Student.findByPk(account.studentId, {
    include: [
      {
        model: Guardian,
        as: 'guardians',
        include: [{ model: User, as: 'user' }]
      }
    ]
  })
  if (!student) {
    throw new Error('Student record not found.')
  }

  const studentClass = student.classId ? await Class.findByPk(student.classId) : null
  const collector = payment.collectedBy ? await User.findByPk(payment.collectedBy) : null
  const financialSettings = await FinancialSettings.findOne({ where: { schoolId: school.id } })
  
  // Find or create template
  let template = await ReceiptTemplate.findOne({ where: { schoolId: school.id } })
  if (!template) {
    template = await ReceiptTemplate.create({
      schoolId: school.id,
      logoUrl: financialSettings ? financialSettings.receiptLogoUrl : null,
      footerText: financialSettings ? financialSettings.receiptFooterText : 'Thank you for your payment.',
      address: school.address || '',
      phone: '',
      email: '',
      gstNumber: '',
      qrPlacement: 'BOTTOM_RIGHT'
    })
  }

  // Fetch allocations and concessions
  const allocations = await FeePaymentAllocation.findAll({
    where: { paymentId },
    include: [{ model: StudentInstallmentSchedule, as: 'installmentSchedule' }]
  })

  const concessions = await FeeConcession.findAll({
    where: { studentFinancialAccountId: account.id, academicYearId: payment.academicYearId }
  })

  // Calculate totals
  const allSchedules = await StudentInstallmentSchedule.findAll({
    where: { studentFinancialAccountId: account.id, academicYearId: payment.academicYearId }
  })
  const totalCharges = allSchedules.reduce((sum, s) => sum + parseFloat(s.plannedAmount), 0)
  const totalDiscount = concessions.reduce((sum, c) => sum + parseFloat(c.calculatedAmount), 0)

  const otherPayments = await FeePayment.findAll({
    where: {
      studentFinancialAccountId: account.id,
      academicYearId: payment.academicYearId,
      status: 'SUCCESS',
      id: { [Op.ne]: payment.id }
    }
  })
  const totalPaidBefore = otherPayments.reduce((sum, p) => sum + parseFloat(p.amount), 0)
  const outstandingBalanceAfter = Math.max(0, totalCharges - totalDiscount - totalPaidBefore - parseFloat(payment.amount))

  // Primary guardian name
  const guardianName = student.guardians && student.guardians.length > 0
    ? student.guardians[0].name || student.guardians[0].user?.name || '—'
    : '—'

  // Build the immutable JSON snapshot
  const receiptSnapshot = {
    school: {
      name: school.name,
      address: template.address || school.address || '',
      phone: template.phone || '',
      email: template.email || '',
      gstNumber: template.gstNumber || '',
      logoUrl: template.logoUrl || null
    },
    student: {
      name: student.name,
      admissionNo: student.admissionNo,
      class: studentClass ? studentClass.name : '—',
      section: studentClass ? studentClass.section : '—',
      guardianName,
      academicYear: activeYear.name
    },
    payment: {
      amount: parseFloat(payment.amount),
      paymentMethod: payment.paymentMethod,
      referenceNumber: payment.referenceNumber,
      receiptDate: payment.paymentDate,
      collectorName: collector ? (collector.name || collector.email) : 'Administrator',
      principalCollected: payment.allocations.reduce((sum, a) => sum + parseFloat(a.principalComponent || a.allocatedAmount), 0),
      lateFeeCollected: payment.allocations.reduce((sum, a) => sum + parseFloat(a.lateFeeComponent || 0), 0),
      totalCollected: parseFloat(payment.amount)
    },
    concessions: concessions.map(c => ({
      concessionType: c.concessionType,
      percentage: c.percentage ? parseFloat(c.percentage) : null,
      amount: c.amount ? parseFloat(c.amount) : null,
      calculatedAmount: parseFloat(c.calculatedAmount)
    })),
    allocations: allocations.map(a => ({
      installmentName: a.installmentSchedule?.installmentName || 'Installment',
      feeHeadName: a.installmentSchedule?.feeHeadName || 'Fee Head',
      allocatedAmount: parseFloat(a.allocatedAmount)
    })),
    totals: {
      totalCharges,
      totalDiscount,
      totalPaidBefore,
      amountPaidNow: parseFloat(payment.amount),
      outstandingBalanceAfter
    },
    template: {
      templateId: template.id,
      version: template.version,
      footerText: template.footerText || 'Thank you for your payment.',
      signatureUrl: template.signatureUrl || null
    }
  }

  // Determine prefix and prefix sequence from FinancialSettings
  const prefix = financialSettings ? financialSettings.receiptPrefix : 'REC'

  // Execute sequence increment and receipt record creation in atomic transaction
  const receipt = await sequelize.transaction(async (t) => {
    // 1. Lock and increment sequence counter
    let seq = await ReceiptSequence.findOne({
      where: { schoolId: school.id, academicYear: activeYear.name, prefix },
      lock: t.LOCK.UPDATE,
      transaction: t
    })
    if (!seq) {
      seq = await ReceiptSequence.create({
        schoolId: school.id,
        academicYear: activeYear.name,
        prefix,
        currentVal: 0,
        createdBy: createdByUserId
      }, { transaction: t })
    }
    
    seq.currentVal += 1
    await seq.save({ transaction: t })

    // Generate unique verification token
    const verificationToken = crypto.randomUUID()

    // 2. Create the PENDING Receipt row
    const newReceipt = await Receipt.create({
      schoolId: school.id,
      academicYearId: payment.academicYearId,
      paymentId: payment.id,
      receiptSequenceId: seq.id,
      prefix,
      sequenceNumber: seq.currentVal,
      academicYearCode: activeYear.name,
      receiptDate: payment.paymentDate,
      status: 'PENDING',
      receiptSnapshot,
      verificationToken,
      generatedAt: new Date(),
      generatedBy: createdByUserId,
      originalReceiptId
    }, { transaction: t })

    // 3. Link replacement back to original voided receipt
    if (originalReceiptId) {
      const orig = await Receipt.findByPk(originalReceiptId, { transaction: t })
      if (orig) {
        orig.status = 'REPLACED'
        orig.replacementReceiptId = newReceipt.id
        await orig.save({ transaction: t })
      }
    }

    return newReceipt
  })

  // Trigger PDF creation asynchronously in background (completely non-blocking)
  setImmediate(() => {
    exports.generatePdfAsync(receipt.id).catch(err => {
      console.error(`Background setImmediate PDF generation error for receipt ${receipt.id}:`, err)
    })
  })

  return receipt
}

/**
 * Runs asynchronously to compile the PDFKit document.
 * Transitions receipt state from PENDING -> GENERATING -> GENERATED (or FAILED).
 */
exports.generatePdfAsync = async (receiptId) => {
  let receipt = await Receipt.findByPk(receiptId)
  if (!receipt) return

  try {
    receipt.status = 'GENERATING'
    await receipt.save()

    // Render PDFKit
    const { relativePath } = await receiptPdfService.generatePdf(receipt, receipt.receiptSnapshot)

    receipt.status = 'GENERATED'
    receipt.pdfPath = relativePath
    receipt.retryCount = 0
    await receipt.save()
  } catch (err) {
    console.error(`Failed to generate PDF for Receipt ID ${receiptId}:`, err)
    
    // Refresh model instance state
    receipt = await Receipt.findByPk(receiptId)
    if (receipt) {
      receipt.status = 'FAILED'
      receipt.retryCount += 1
      // Calculate exponential backoff (e.g. 5, 10, 15, 20, 25 minutes)
      const delayMinutes = 5 * receipt.retryCount
      receipt.nextRetryAt = new Date(Date.now() + delayMinutes * 60 * 1000)
      await receipt.save()
    }
  }
}

/**
 * Marks a receipt as VOID.
 * Audit logs the action without modifying the payment.
 */
exports.voidReceipt = async (receiptId, reason, voidedByUserId, req) => {
  const receipt = await Receipt.findByPk(receiptId)
  if (!receipt) {
    throw new Error(`Receipt record not found for ID: ${receiptId}`)
  }
  if (receipt.status === 'VOID' || receipt.status === 'REPLACED') {
    throw new Error(`Receipt is already void or replaced. Current status: ${receipt.status}`)
  }

  receipt.status = 'VOID'
  receipt.voidedAt = new Date()
  receipt.voidedBy = voidedByUserId
  receipt.replacementReason = reason
  await receipt.save()

  // Audit Log activity
  await logActivity(
    req,
    'RECEIPT_VOIDED',
    `Voided receipt ${receipt.prefix}/${receipt.academicYearCode}/${String(receipt.sequenceNumber).padStart(6, '0')}`,
    {
      schoolId: receipt.schoolId,
      receiptId: receipt.id,
      paymentId: receipt.paymentId,
      voidedBy: voidedByUserId,
      reason
    }
  )

  return receipt
}
