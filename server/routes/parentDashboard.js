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
router.get('/child/:studentId/fees', protect, parentChildProtect, getChildFees)
router.get('/child/:studentId/assessments', protect, parentChildProtect, getChildAssessments)
router.get('/child/:studentId/behaviour', protect, parentChildProtect, getChildBehaviour)

// Parent Alert / Notification APIs
const notificationCtrl = require('../controllers/parentNotificationController')
router.get('/notifications/unread-count', protect, notificationCtrl.getUnreadCount)
router.get('/notifications', protect, notificationCtrl.list)

module.exports = router
