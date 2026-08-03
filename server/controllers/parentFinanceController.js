const { logActivity } = require('../services/activityService')
const parentFinanceService = require('../services/parentFinanceService')
const { Receipt, FeePayment, StudentFinancialAccount } = require('../models')
const path = require('path')
const fs = require('fs')

/**
 * Common payload wrapper
 */
const sendResponse = (res, data) => {
  if (!data) {
    return res.status(404).json({
      success: false,
      message: 'Finance record not found for this academic year',
      data: null
    })
  }
  return res.json({
    success: true,
    data,
    meta: {
      timestamp: new Date().toISOString()
    }
  })
}

/**
 * Dashboard
 */
exports.getFinanceDashboard = async (req, res, next) => {
  try {
    const { academicYearId } = req.query
    const { studentId } = req.params
    const schoolId = req.user.schoolId // Wait, parent might not have schoolId on req.user? Let's check `Student`'s schoolId instead.

    // Get schoolId from the student directly since parent might have multiple children in different schools?
    const { Student, School } = require('../models')
    const student = await Student.findByPk(studentId, {
      include: [{ model: School, attributes: ['name', 'logo', 'phone', 'email'] }]
    })
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' })

    const data = await parentFinanceService.getDashboard(student.schoolId, studentId, academicYearId)
    
    // Add branding and analytics availability
    data.branding = {
      schoolName: student.School ? student.School.name : '',
      schoolLogo: student.School ? student.School.logo : null,
      schoolPhone: student.School ? student.School.phone : null,
      schoolEmail: student.School ? student.School.email : null
    }
    data.analyticsAvailable = true
    data.analyticsVersion = "1.0"

    return sendResponse(res, data)
  } catch (err) {
    next(err)
  }
}

/**
 * Installments Timeline
 */
exports.getFinanceInstallments = async (req, res, next) => {
  try {
    const { academicYearId } = req.query
    const { studentId } = req.params
    const { Student } = require('../models')
    const student = await Student.findByPk(studentId)

    const data = await parentFinanceService.getInstallments(student.schoolId, studentId, academicYearId)

    return sendResponse(res, data)
  } catch (err) {
    next(err)
  }
}

/**
 * Payments
 */
exports.getFinancePayments = async (req, res, next) => {
  try {
    const { academicYearId } = req.query
    const { studentId } = req.params
    const { Student } = require('../models')
    const student = await Student.findByPk(studentId)

    const data = await parentFinanceService.getPaymentHistory(student.schoolId, studentId, academicYearId)
    
    logActivity(req, 'PARENT_VIEWED_PAYMENT_HISTORY', `Parent viewed payment history for student ${studentId}`, { studentId, schoolId: student.schoolId })

    return sendResponse(res, data)
  } catch (err) {
    next(err)
  }
}

/**
 * Receipts Listing
 */
exports.getFinanceReceipts = async (req, res, next) => {
  try {
    const { academicYearId } = req.query
    const { studentId } = req.params
    const { Student } = require('../models')
    const student = await Student.findByPk(studentId)

    const data = await parentFinanceService.getReceipts(student.schoolId, studentId, academicYearId)
    return sendResponse(res, data)
  } catch (err) {
    next(err)
  }
}

/**
 * Fee Breakdown
 */
exports.getFinanceBreakdown = async (req, res, next) => {
  try {
    const { academicYearId } = req.query
    const { studentId } = req.params
    const { Student } = require('../models')
    const student = await Student.findByPk(studentId)

    const data = await parentFinanceService.getFeeBreakdown(student.schoolId, studentId, academicYearId)
    return sendResponse(res, data)
  } catch (err) {
    next(err)
  }
}

/**
 * Concessions
 */
exports.getFinanceConcessions = async (req, res, next) => {
  try {
    const { academicYearId } = req.query
    const { studentId } = req.params
    const { Student } = require('../models')
    const student = await Student.findByPk(studentId)

    const data = await parentFinanceService.getConcessions(student.schoolId, studentId, academicYearId)
    return sendResponse(res, data)
  } catch (err) {
    next(err)
  }
}

/**
 * Outstanding Summary
 */
exports.getFinanceSummary = async (req, res, next) => {
  try {
    const { academicYearId } = req.query
    const { studentId } = req.params
    const { Student } = require('../models')
    const student = await Student.findByPk(studentId)

    const data = await parentFinanceService.getSummary(student.schoolId, studentId, academicYearId)
    return sendResponse(res, data)
  } catch (err) {
    next(err)
  }
}

/**
 * Receipt Metadata
 */
exports.getReceiptMetadata = async (req, res, next) => {
  try {
    const { studentId, id } = req.params
    const result = await parentFinanceService.validateReceiptOwnership(id, studentId, req.guardianId)
    if (!result) return res.status(404).json({ success: false, message: 'Receipt not found or access denied' })

    const r = result.receipt
    logActivity(req, 'PARENT_VIEWED_RECEIPT', `Parent viewed receipt metadata ${r.id}`, { receiptId: r.id, studentId })

    const data = {
      receiptNumber: `${r.prefix}/${r.academicYearCode}/${String(r.sequenceNumber).padStart(6, '0')}`,
      generatedAt: r.generatedAt || r.createdAt,
      amount: parseFloat(r.payment ? r.payment.amount : 0),
      status: r.status,
      paymentMethod: r.payment ? r.payment.paymentMethod : 'UNKNOWN',
      pdfAvailable: ['GENERATED'].includes(r.status)
    }

    return sendResponse(res, data)
  } catch (err) {
    next(err)
  }
}

/**
 * Download Receipt PDF securely
 */
exports.downloadReceiptPdf = async (req, res, next) => {
  try {
    const { studentId, id } = req.params
    
    // Strict isolation chain verification using shared helper
    const result = await parentFinanceService.validateReceiptOwnership(id, studentId, req.guardianId)
    if (!result) {
      return res.status(404).json({ success: false, message: 'Receipt not found or access denied' })
    }

    const receipt = result.receipt

    if (receipt.status !== 'GENERATED' && receipt.status !== 'VOID') {
      return res.status(400).json({ success: false, message: `PDF is not available for receipt status: ${receipt.status}` })
    }

    let filePath = receipt.pdfPath
    if (!filePath || !fs.existsSync(filePath)) {
      // Regeneration Cooldown Protection
      if (receipt.lastRegeneratedAt && (Date.now() - new Date(receipt.lastRegeneratedAt).getTime() < 300000)) {
        return res.status(429).json({ success: false, message: 'Too many regeneration requests. Please try again after 5 minutes.' })
      }
      if (receipt.receiptRegenerationCount >= 5) {
        return res.status(400).json({ success: false, message: 'Maximum PDF regeneration limit reached. Please contact administration.' })
      }

      // Inline auto-recovery
      const { generatePdf } = require('../services/receiptPdfService')
      try {
        const genResult = await generatePdf(receipt, receipt.receiptSnapshot)
        filePath = genResult.absolutePath
        
        // Update regeneration counters
        await receipt.update({
          pdfPath: genResult.absolutePath,
          receiptRegenerationCount: receipt.receiptRegenerationCount + 1,
          lastRegeneratedAt: new Date()
        })
      } catch (genErr) {
        console.error('PDF generation error:', genErr)
        return res.status(500).json({ success: false, message: 'Failed to recover missing PDF' })
      }
    }

    const formattedReceiptNumber = `${receipt.prefix}/${receipt.academicYearCode}/${String(receipt.sequenceNumber).padStart(6, '0')}`

    logActivity(req, 'PARENT_DOWNLOADED_RECEIPT', `Parent downloaded receipt ${receipt.id} for student ${studentId}`, { 
      parentId: req.user.id,
      studentId: result.student.id,
      receiptId: receipt.id, 
      receiptNumber: formattedReceiptNumber,
      academicYearId: receipt.academicYearId,
      schoolId: result.student.schoolId,
      downloadedAt: new Date().toISOString()
    })

    const fileName = `Receipt_${receipt.prefix}_${receipt.sequenceNumber}.pdf`.replace(/\//g, '_')
    res.download(filePath, fileName)

  } catch (err) {
    next(err)
  }
}
