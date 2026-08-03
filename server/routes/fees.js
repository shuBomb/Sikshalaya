const express = require('express')
const router = express.Router()
const { protect, authorize } = require('../middleware/auth')
const c = require('../controllers/feeController')

router.use(protect)



// --- Academic Years ---
router.get('/academic-years', authorize('superadmin', 'principal'), c.getAcademicYears)
router.post('/academic-years', authorize('superadmin', 'principal'), c.createAcademicYear)
router.put('/academic-years/:id', authorize('superadmin', 'principal'), c.updateAcademicYear)
router.patch('/academic-years/:id/activate', authorize('superadmin', 'principal'), c.activateAcademicYear)
router.patch('/academic-years/:id/archive', authorize('superadmin', 'principal'), c.archiveAcademicYear)

// --- Financial Settings ---
router.get('/settings', authorize('superadmin', 'principal'), c.getFinancialSettings)
router.put('/settings', authorize('superadmin', 'principal'), c.updateFinancialSettings)

// --- Fee Heads ---
router.get('/heads', authorize('superadmin', 'principal'), c.getFeeHeads)
router.post('/heads', authorize('superadmin', 'principal'), c.createFeeHead)
router.put('/heads/:id', authorize('superadmin', 'principal'), c.updateFeeHead)
router.delete('/heads/:id', authorize('superadmin', 'principal'), c.deleteFeeHead)

// --- Fee Structures & Builder ---
router.get('/structures', authorize('superadmin', 'principal'), c.getFeeStructures)
router.get('/structures/:id', authorize('superadmin', 'principal'), c.getStructureDetail)
router.post('/structures', authorize('superadmin', 'principal'), c.createFeeStructure)
router.post('/structures/:id/duplicate', authorize('superadmin', 'principal'), c.duplicateFeeStructure)
router.post('/structures/:id/version', authorize('superadmin', 'principal'), c.createStructureVersion)
router.put('/structures/:id', authorize('superadmin', 'principal'), c.updateFeeStructure)
router.patch('/structures/:id/archive', authorize('superadmin', 'principal'), c.archiveFeeStructure)

// --- Assignments & Overrides ---
router.get('/assignments', authorize('superadmin', 'principal'), c.getAssignments)
router.get('/classes/:classId/assignment', authorize('superadmin', 'principal'), c.getClassAssignment)
router.get('/students/:studentId/structure', authorize('superadmin', 'principal'), c.getStudentStructure)
router.get('/student-accounts/:studentId', authorize('superadmin', 'principal'), c.getStudentAccountDetail)
router.post('/assignments', authorize('superadmin', 'principal'), c.createFeeAssignment)
router.patch('/assignments/:id/close', authorize('superadmin', 'principal'), c.closeFeeAssignment)

// --- Dashboard Operational Metrics ---
router.get('/dashboard', authorize('superadmin', 'principal'), c.getDashboard)
router.get('/dashboard-metrics', authorize('superadmin', 'principal'), c.getOperationalMetrics)

// --- Phase 2A Finance Engine Routes ---
router.get('/finance-dashboard', authorize('superadmin', 'principal'), c.getFinanceDashboard)
router.get('/students/:studentId/ledger', authorize('superadmin', 'principal'), c.getStudentLedger)
router.post('/payments/preview', authorize('superadmin', 'principal'), c.previewPayment)
router.post('/payments', authorize('superadmin', 'principal'), c.collectPayment)
router.get('/payments', authorize('superadmin', 'principal'), c.getPayments)
router.get('/payments/:id', authorize('superadmin', 'principal'), c.getPaymentDetails)
router.post('/concessions', authorize('superadmin', 'principal'), c.createConcession)
router.get('/concessions', authorize('superadmin', 'principal'), c.getConcessions)
router.put('/concessions/:id', authorize('superadmin', 'principal'), c.updateConcession)

// --- Phase 2B Receipt Management Routes ---
router.get('/receipts', authorize('superadmin', 'principal'), c.getReceipts)
router.get('/receipts/:id', authorize('superadmin', 'principal'), c.getReceiptDetails)
router.get('/receipts/:id/download', authorize('superadmin', 'principal'), c.downloadReceiptPdf)
router.get('/receipts/:id/reprint', authorize('superadmin', 'principal'), c.reprintReceipt)
router.patch('/receipts/:id/void', authorize('superadmin', 'principal'), c.voidReceipt)
router.post('/payments/:paymentId/receipt', authorize('superadmin', 'principal'), c.generateReceiptForPayment)

router.get('/receipt-template', authorize('superadmin', 'principal'), c.getReceiptTemplate)
router.put('/receipt-template', authorize('superadmin', 'principal'), c.updateReceiptTemplate)

// Retained legacy endpoints (for backward compatibility)
router.get('/', authorize('superadmin', 'principal'), c.getFees)
router.post('/', authorize('superadmin', 'principal'), c.createFee)
router.put('/:id', authorize('superadmin', 'principal'), c.updateFee)

module.exports = router
