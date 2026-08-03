const express = require('express')
const router = express.Router()
const { login, logout, me, changePassword, acceptNorms, forgotPassword, resetPassword } = require('../controllers/authController')
const { protect } = require('../middleware/auth')
const { loginLimiter, otpSendLimiter, otpVerifyLimiter } = require('../middleware/rateLimit')

router.post('/login', loginLimiter, login)
router.post('/logout', protect, logout)
router.get('/me', protect, me)
router.put('/change-password', protect, changePassword)
router.post('/accept-norms', protect, acceptNorms)
router.post('/forgot-password', otpSendLimiter, forgotPassword)
router.post('/reset-password', otpVerifyLimiter, resetPassword)

module.exports = router
