const express = require('express')
const router = express.Router()
const { protect } = require('../middleware/auth')
const { parentChildProtect } = require('../middleware/parentAuth')
const {
  getChildren,
  getChildProfile,
  getChildDashboard,
  getChildAttendance,
  getChildFees,
  getChildAssessments,
  getChildBehaviour
} = require('../controllers/parentDashboardController')

router.get('/children', protect, getChildren)
router.get('/child/:studentId', protect, parentChildProtect, getChildProfile)
router.get('/child/:studentId/dashboard', protect, parentChildProtect, getChildDashboard)
router.get('/child/:studentId/attendance', protect, parentChildProtect, getChildAttendance)
// [DEPRECATED] Legacy Fees API - Will be removed in Phase 3
router.get('/child/:studentId/fees', protect, parentChildProtect, getChildFees)
router.get('/child/:studentId/assessments', protect, parentChildProtect, getChildAssessments)
router.get('/child/:studentId/behaviour', protect, parentChildProtect, getChildBehaviour)

// --- Phase 2C: Parent Finance Portal ---
const financeCtrl = require('../controllers/parentFinanceController')
router.get('/child/:studentId/finance/dashboard', protect, parentChildProtect, financeCtrl.getFinanceDashboard)
router.get('/child/:studentId/finance/summary', protect, parentChildProtect, financeCtrl.getFinanceSummary)
router.get('/child/:studentId/finance/installments', protect, parentChildProtect, financeCtrl.getFinanceInstallments)
router.get('/child/:studentId/finance/payments', protect, parentChildProtect, financeCtrl.getFinancePayments)
router.get('/child/:studentId/finance/receipts', protect, parentChildProtect, financeCtrl.getFinanceReceipts)
router.get('/child/:studentId/finance/receipts/:id', protect, parentChildProtect, financeCtrl.getReceiptMetadata)
router.get('/child/:studentId/finance/breakdown', protect, parentChildProtect, financeCtrl.getFinanceBreakdown)
router.get('/child/:studentId/finance/concessions', protect, parentChildProtect, financeCtrl.getFinanceConcessions)
router.get('/child/:studentId/finance/receipts/:id/download', protect, parentChildProtect, financeCtrl.downloadReceiptPdf)

// Parent Alert / Notification APIs
const notificationCtrl = require('../controllers/parentNotificationController')
router.get('/notifications/unread-count', protect, notificationCtrl.getUnreadCount)
router.get('/notifications', protect, notificationCtrl.list)

module.exports = router
