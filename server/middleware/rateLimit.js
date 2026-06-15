const rateLimit = require('express-rate-limit')

// Helper function to skip rate limiting in development/test modes
const skipInDevOrTest = (req, res) => {
  return process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test'
}

// Rate limit for standard email/password login
exports.loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 requests per windowMs
  message: {
    success: false,
    message: 'Too many login attempts from this IP. Please try again after 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInDevOrTest,
})

// Network-level rate limit for sending OTP
exports.otpSendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs
  message: {
    success: false,
    message: 'Too many OTP requests from this IP. Please try again after 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInDevOrTest,
})

// Network-level rate limit for verifying OTP
exports.otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 attempts per windowMs
  message: {
    success: false,
    message: 'Too many verification attempts from this IP. Please try again after 15 minutes.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInDevOrTest,
})
