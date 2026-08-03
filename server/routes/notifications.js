const express = require('express')
const router = express.Router()
const ctrl = require('../controllers/notificationController')
const { protect } = require('../middleware/auth')

router.use(protect)
router.get('/', ctrl.list)
router.patch('/read-all', ctrl.markAllRead)
router.patch('/:id/read', ctrl.markRead)
router.post('/register-token', ctrl.registerToken)
router.post('/unregister-token', ctrl.unregisterToken)

module.exports = router
