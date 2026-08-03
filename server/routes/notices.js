const express = require('express')
const router = express.Router()
const { protect, authorize } = require('../middleware/auth')
const c = require('../controllers/noticeController')

router.use(protect)

router.get('/', c.list)
router.get('/unread-count', c.getUnreadCount)
router.post('/', authorize('superadmin', 'principal'), c.create)
router.post('/read-all', c.markAllRead)
router.post('/:id/read', c.markRead)
router.delete('/:id', authorize('superadmin', 'principal'), c.remove)

module.exports = router
