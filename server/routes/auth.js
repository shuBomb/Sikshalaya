const express = require('express')
const router = express.Router()
const { login, logout, me, changePassword, acceptNorms } = require('../controllers/authController')
const { protect } = require('../middleware/auth')
const { loginLimiter } = require('../middleware/rateLimit')

router.post('/login', loginLimiter, login)
router.post('/logout', protect, logout)
router.get('/me', protect, me)
router.put('/change-password', protect, changePassword)
router.post('/accept-norms', protect, acceptNorms)

module.exports = router
