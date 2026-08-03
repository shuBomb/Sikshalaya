const crypto = require('crypto')
const jwt = require('jsonwebtoken')
const { Op } = require('sequelize')
const { sequelize } = require('../config/db')
const { User, Guardian, Student, StudentGuardian, School, Class, OtpVerification } = require('../models')
const { normalizePhone } = require('../utils/phone')

const { getParentSessionData } = require('../services/parentSessionService')

// POST /api/auth/parent/send-otp
exports.sendOtp = async (req, res, next) => {
  try {
    const rawPhone = req.body.phone
    if (!rawPhone) {
      return res.status(400).json({ success: false, message: 'Phone number is required' })
    }
    const phone = normalizePhone(rawPhone)

    // Find parent User
    const user = await User.findOne({ where: { phone, role: 'parent' } })
    if (!user) {
      return res.status(404).json({ success: false, message: 'No parent account found with this phone number' })
    }
    if (user.status !== 'ACTIVE') {
      return res.status(401).json({ success: false, message: 'Your parent account is suspended or inactive' })
    }

    // Rate Limiting Check: Max 5 OTP requests in 15 minutes per phone
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000)
    const otpCount = await OtpVerification.count({
      where: {
        phone,
        createdAt: { [Op.gte]: fifteenMinutesAgo }
      }
    })
    if (otpCount >= 5) {
      return res.status(429).json({ success: false, message: 'Too many OTP requests. Please try again after 15 minutes.' })
    }

    // Invalidate all previous unverified OTP records for the same phone
    await OtpVerification.update(
      { expiresAt: new Date() },
      { where: { phone, verified: false, expiresAt: { [Op.gt]: new Date() } } }
    )

    // Cryptographically secure 6-digit numeric OTP code
    const otpCode = crypto.randomInt(100000, 1000000).toString()
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000)

    // Save OTP
    await OtpVerification.create({
      phone,
      code: otpCode,
      expiresAt,
      verified: false
    })

    if (process.env.NODE_ENV === 'development') {
      console.log(`[PARENT AUTH] OTP code for ${phone} is: ${otpCode}`)
    }

    res.json({
      success: true,
      message: 'OTP sent successfully',
      otp: otpCode
    })
  } catch (err) {
    next(err)
  }
}

// POST /api/auth/parent/verify-otp
exports.verifyOtp = async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const { phone: rawPhone, otp } = req.body
    if (!rawPhone || !otp) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Phone and OTP are required' })
    }
    const phone = normalizePhone(rawPhone)

    // Find active verification code with write-lock (SELECT FOR UPDATE)
    const verification = await OtpVerification.findOne({
      where: {
        phone,
        code: otp,
        verified: false,
        expiresAt: { [Op.gt]: new Date() }
      },
      transaction: t,
      lock: t.LOCK.UPDATE
    })

    if (!verification) {
      const latestVerification = await OtpVerification.findOne({
        where: { phone, verified: false },
        order: [['createdAt', 'DESC']],
        transaction: t,
        lock: t.LOCK.UPDATE
      })

      if (latestVerification) {
        latestVerification.attempts += 1
        if (latestVerification.attempts >= 5) {
          latestVerification.expiresAt = new Date()
        }
        await latestVerification.save({ transaction: t })
      }

      await t.commit()

      if (latestVerification && latestVerification.attempts >= 5) {
        return res.status(401).json({
          success: false,
          message: 'Verification code has been locked due to too many failed attempts'
        })
      }

      const expiredMatch = await OtpVerification.findOne({
        where: { phone, code: otp, verified: false, expiresAt: { [Op.lte]: new Date() } }
      })

      if (expiredMatch) {
        return res.status(401).json({ success: false, message: 'Verification code has expired. Please request a new one' })
      }

      return res.status(401).json({ success: false, message: 'Invalid verification code' })
    }

    if (verification.attempts >= 5) {
      verification.expiresAt = new Date()
      await verification.save({ transaction: t })
      await t.commit()
      return res.status(401).json({
        success: false,
        message: 'Verification code has been locked due to too many failed attempts'
      })
    }

    verification.verified = true
    verification.usedAt = new Date()
    await verification.save({ transaction: t })

    const user = await User.findOne({
      where: { phone, role: 'parent' },
      transaction: t
    })

    if (!user) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'No parent account found with this phone number' })
    }
    if (user.status !== 'ACTIVE') {
      await t.rollback()
      return res.status(401).json({ success: false, message: 'Your parent account is suspended or inactive' })
    }

    await user.update({ lastLogin: new Date() }, { transaction: t })
    await t.commit()

    // Retrieve session payload consistently
    const sessionData = await getParentSessionData(user.id)
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    })

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === 'true',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })

    res.json({
      success: true,
      token,
      ...sessionData
    })
  } catch (err) {
    if (t && !t.finished) {
      await t.rollback()
    }
    next(err)
  }
}

// GET /api/auth/parent/me
exports.getMe = async (req, res, next) => {
  try {
    const user = req.user
    if (user.role !== 'parent') {
      return res.status(403).json({ success: false, message: 'Access denied: Not a parent user' })
    }

    const sessionData = await getParentSessionData(user.id)
    res.json({
      success: true,
      ...sessionData
    })
  } catch (err) {
    next(err)
  }
}

// POST /api/auth/parent/logout
exports.logout = (req, res) => {
  res.cookie('token', '', { httpOnly: true, expires: new Date(0) })
  res.json({ success: true, message: 'Logged out' })
}
