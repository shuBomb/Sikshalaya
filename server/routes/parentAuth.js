const express = require('express')
const router = express.Router()
const { sendOtp, verifyOtp, getMe, logout } = require('../controllers/parentAuthController')
const { protect } = require('../middleware/auth')
const { parentSendOtpRules, parentVerifyOtpRules } = require('../middleware/validate')
const { otpSendLimiter, otpVerifyLimiter } = require('../middleware/rateLimit')

router.post('/send-otp', otpSendLimiter, parentSendOtpRules, sendOtp)
router.post('/verify-otp', otpVerifyLimiter, parentVerifyOtpRules, verifyOtp)
router.post('/logout', protect, logout)
router.get('/me', protect, getMe)

module.exports = router
