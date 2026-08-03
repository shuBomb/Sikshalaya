const jwt = require('jsonwebtoken')
const { User, School, VerificationToken } = require('../models')




// POST /auth/login — verify credentials, return JWT directly (no OTP)
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' })
    }

    const user = await User.findOne({ where: { email: email.toLowerCase() } })
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' })
    }
    if (user.status !== 'ACTIVE') {
      return res.status(401).json({ success: false, message: 'Account is inactive' })
    }

    await user.update({ lastLogin: new Date() })

    const token = jwt.sign({ id: user.id, tokenVersion: user.tokenVersion }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    })

    res.cookie('token', token, {
      httpOnly: true,
      // secure: false so the cookie is stored on HTTP (staging uses HTTP, not HTTPS)
      // Set COOKIE_SECURE=true in .env only when the server has a valid TLS cert
      secure: process.env.COOKIE_SECURE === 'true',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })

    // Fetch school name so mobile app can display it without a separate call
    let schoolName = null
    let principal = null
    let settings = null
    if (user.schoolId) {
      const school = await School.findByPk(user.schoolId, { attributes: ['name'] })
      schoolName = school?.name || null
      principal = await User.findOne({
        where: { role: 'principal', schoolId: user.schoolId },
        attributes: ['name', 'email']
      })
      const { SchoolSettings } = require('../models')
      settings = await SchoolSettings.findOne({ where: { schoolId: user.schoolId } })
    }
    const superadmin = await User.findOne({
      where: { role: 'superadmin' },
      attributes: ['name', 'email']
    })

    const currentVersion = settings ? (settings.teacherNormsVersion || 0) : 0
    const acceptedVersion = user.normsAcceptedVersion || 0
    const requiresNormsAcceptance = user.role === 'teacher' && settings && settings.teacherNorms && (currentVersion > acceptedVersion) ? true : false

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        schoolId: user.schoolId,
        schoolName,
        principal: principal ? principal.toJSON() : null,
        superadmin: superadmin ? superadmin.toJSON() : null,
        teacherNorms: settings ? settings.teacherNorms : null,
        teacherNormsVersion: currentVersion,
        normsAcceptedVersion: acceptedVersion,
        normsAcceptedAt: user.normsAcceptedAt || null,
        requiresNormsAcceptance,
      },
    })
  } catch (err) {
    next(err)
  }
}


exports.logout = (req, res) => {
  res.cookie('token', '', { httpOnly: true, expires: new Date(0) })
  res.json({ success: true, message: 'Logged out' })
}

exports.me = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: { exclude: ['password'] },
      include: [{ model: School, attributes: ['id','name','code','city','plan','status'], required: false }],
    })
    
    let principal = null
    if (user.schoolId) {
      principal = await User.findOne({
        where: { role: 'principal', schoolId: user.schoolId },
        attributes: ['name', 'email']
      })
    }
    const superadmin = await User.findOne({
      where: { role: 'superadmin' },
      attributes: ['name', 'email']
    })

    const { SchoolSettings } = require('../models')
    let settings = null
    if (user.schoolId) {
      settings = await SchoolSettings.findOne({ where: { schoolId: user.schoolId } })
    }

    const userData = user.toJSON()
    userData.principal = principal ? principal.toJSON() : null
    userData.superadmin = superadmin ? superadmin.toJSON() : null
    if (settings) {
      userData.settings = settings.toJSON()
    }

    const currentVersion = settings ? (settings.teacherNormsVersion || 0) : 0
    const acceptedVersion = user.normsAcceptedVersion || 0
    const requiresNormsAcceptance = user.role === 'teacher' && settings && settings.teacherNorms && (currentVersion > acceptedVersion) ? true : false

    userData.teacherNorms = settings ? settings.teacherNorms : null
    userData.teacherNormsVersion = currentVersion
    userData.normsAcceptedVersion = acceptedVersion
    userData.normsAcceptedAt = user.normsAcceptedAt || null
    userData.requiresNormsAcceptance = requiresNormsAcceptance

    res.json({ success: true, user: userData, data: userData })
  } catch (err) {
    next(err)
  }
}

exports.acceptNorms = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }
    if (user.role !== 'teacher') {
      return res.status(403).json({ success: false, message: 'Only teachers need to accept norms' })
    }
    if (!user.schoolId) {
      return res.status(400).json({ success: false, message: 'User has no school assigned' })
    }

    const { SchoolSettings, TeacherNormAcceptance } = require('../models')
    const settings = await SchoolSettings.findOne({ where: { schoolId: user.schoolId } })
    if (!settings || !settings.teacherNorms) {
      return res.status(400).json({ success: false, message: 'No teacher norms configured for this school' })
    }

    const version = settings.teacherNormsVersion || 1

    await user.update({
      normsAcceptedVersion: version,
      normsAcceptedAt: new Date()
    })

    const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || ''
    const ua = req.headers['user-agent'] || ''

    await TeacherNormAcceptance.create({
      teacherId: user.id,
      schoolId: user.schoolId,
      normsVersion: version,
      acceptedAt: new Date(),
      ipAddress: ip,
      userAgent: ua
    })

    res.json({
      success: true,
      message: 'Norms accepted successfully',
      data: {
        normsAcceptedVersion: version,
        normsAcceptedAt: user.normsAcceptedAt
      }
    })
  } catch (err) {
    next(err)
  }
}

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body
    const user = await User.findByPk(req.user.id)
    if (!(await user.matchPassword(currentPassword))) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' })
    }
    user.password = newPassword
    await user.save()
    res.json({ success: true, message: 'Password updated' })
  } catch (err) {
    next(err)
  }
}

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const user = await User.findOne({ where: { email: normalizedEmail } })

    // Privacy Guard: Return generic message if user not found or inactive
    if (!user || user.status !== 'ACTIVE') {
      return res.json({
        success: true,
        message: 'If your email is registered with us, you will receive a reset code.'
      })
    }

    const { Op } = require('sequelize')
    // Check 60-second cooldown per user
    const oneMinuteAgo = new Date(Date.now() - 60 * 1000)
    const recentToken = await VerificationToken.findOne({
      where: {
        userId: user.id,
        type: 'PASSWORD_RESET',
        createdAt: { [Op.gt]: oneMinuteAgo },
        consumedAt: null
      }
    })

    if (recentToken) {
      return res.status(429).json({
        success: false,
        message: 'Please wait 60 seconds before requesting another code.'
      })
    }

    // Invalidate previous PASSWORD_RESET tokens
    await VerificationToken.update(
      { consumedAt: new Date() },
      { where: { userId: user.id, type: 'PASSWORD_RESET', consumedAt: null } }
    )

    // Generate secure 6-digit OTP
    const code = Math.floor(100000 + Math.random() * 900000).toString()
    console.log('[DEBUG] Reset OTP for', normalizedEmail, 'is:', code)
    const crypto = require('crypto')
    const codeHash = crypto.createHash('sha256').update(code + process.env.JWT_SECRET).digest('hex')
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000) // 15 mins expiry

    // Save token
    await VerificationToken.create({
      userId: user.id,
      type: 'PASSWORD_RESET',
      destination: normalizedEmail,
      codeHash,
      expiresAt,
      maxAttempts: 5,
      attempts: 0
    })

    const emailService = require('../services/emailService')
    await emailService.sendVerificationEmail({
      type: 'PASSWORD_RESET',
      name: user.name,
      email: normalizedEmail,
      code,
      expiresIn: '15 minutes'
    })

    return res.json({
      success: true,
      message: 'If your email is registered with us, you will receive a reset code.'
    })
  } catch (err) {
    next(err)
  }
}

exports.resetPassword = async (req, res, next) => {
  try {
    const { email, code, password } = req.body
    if (!email || !code || !password) {
      return res.status(400).json({ success: false, message: 'Email, code, and new password are required' })
    }

    const normalizedEmail = email.trim().toLowerCase()
    const user = await User.findOne({ where: { email: normalizedEmail } })
    if (!user || user.status !== 'ACTIVE') {
      return res.status(400).json({ success: false, message: 'Invalid request or account inactive' })
    }

    // Find the latest pending PASSWORD_RESET token
    const token = await VerificationToken.findOne({
      where: {
        userId: user.id,
        type: 'PASSWORD_RESET',
        consumedAt: null
      },
      order: [['createdAt', 'DESC']]
    })

    if (!token) {
      return res.status(400).json({ success: false, message: 'No active reset request found' })
    }

    // Expiry check
    if (new Date() > token.expiresAt) {
      token.consumedAt = new Date()
      await token.save()
      return res.status(400).json({ success: false, message: 'Reset code has expired. Please request a new one.' })
    }

    // Lockout check
    if (token.attempts >= token.maxAttempts) {
      token.consumedAt = new Date()
      await token.save()
      return res.status(400).json({ success: false, message: 'Too many incorrect attempts. Please request a new code.' })
    }

    // Code verification
    const crypto = require('crypto')
    const codeHash = crypto.createHash('sha256').update(code.trim() + process.env.JWT_SECRET).digest('hex')
    if (token.codeHash !== codeHash) {
      token.attempts += 1
      if (token.attempts >= token.maxAttempts) {
        token.consumedAt = new Date()
      }
      await token.save()

      if (token.attempts >= token.maxAttempts) {
        return res.status(400).json({ success: false, message: 'Too many incorrect attempts. Please request a new code.' })
      }
      return res.status(400).json({ success: false, message: 'Invalid verification code' })
    }

    // Code is correct! Update password and bump tokenVersion to invalidate sessions
    user.password = password
    user.tokenVersion += 1
    await user.save()

    // Consume the token
    token.consumedAt = new Date()
    await token.save()

    // Consume all other pending reset tokens
    await VerificationToken.update(
      { consumedAt: new Date() },
      { where: { userId: user.id, type: 'PASSWORD_RESET', consumedAt: null } }
    )

    // Log Activity
    const { logActivity } = require('../services/activityService')
    req.user = user // temporarily assign user for req actor metadata
    await logActivity(req, 'password_reset', `Password reset completed for ${normalizedEmail}`, {
      userId: user.id,
      email: normalizedEmail,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
      performedBy: 'self',
      success: true
    })

    return res.json({ success: true, message: 'Password reset successful. Please log in with your new password.' })
  } catch (err) {
    next(err)
  }
}

