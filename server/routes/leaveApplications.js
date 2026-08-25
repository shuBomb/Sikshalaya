const express = require('express')
const router = express.Router()
const { protect, authorize } = require('../middleware/auth')
const { leaveApplicationRules, leaveApplicationStatusRules } = require('../middleware/validate')
const c = require('../controllers/leaveApplications')

router.use(protect)

// Admin/Principal routes
router.get('/', authorize('superadmin', 'principal'), c.getLeaveApplications)
router.patch('/:id/status', authorize('superadmin', 'principal'), leaveApplicationStatusRules, c.updateLeaveApplicationStatus)

// Teacher routes
router.post('/me', leaveApplicationRules, c.createLeaveApplication)
router.get('/me', c.getMyLeaveApplications)

module.exports = router
