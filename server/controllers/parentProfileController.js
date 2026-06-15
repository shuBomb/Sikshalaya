const { User, Guardian } = require('../models')
const { sequelize } = require('../config/db')
const { Op } = require('sequelize')
const fs = require('fs')
const path = require('path')
const { logActivity } = require('../services/activityService')

/**
 * Helper to construct profile object with dynamic fully-qualified avatarUrl.
 * Also checks if the file physically exists on disk.
 */
const formatProfile = (req, user, guardian) => {
  let avatar = user.avatar || null
  let avatarUrl = null

  if (avatar) {
    // Verify file existence on disk to protect against orphaned database entries
    const filename = path.basename(avatar)
    const physicalPath = path.join(__dirname, '../public/uploads/profile-images', filename)
    if (fs.existsSync(physicalPath)) {
      const baseUrl = `${req.protocol}://${req.get('host')}`
      avatarUrl = `${baseUrl}${avatar}`
    } else {
      avatar = null
    }
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone || null,
    avatar,
    avatarUrl,
    profileCompleted: guardian ? guardian.profileCompleted : false
  }
}

// GET /api/parent/profile
exports.getProfile = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    const guardian = await Guardian.findOne({ where: { userId: user.id } })
    res.json({
      success: true,
      profile: formatProfile(req, user, guardian)
    })
  } catch (err) {
    next(err)
  }
}

// PUT /api/parent/profile
exports.updateProfile = async (req, res, next) => {
  let t
  try {
    const { name, email } = req.body
    
    const user = await User.findByPk(req.user.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    const guardian = await Guardian.findOne({ where: { userId: user.id } })
    if (!guardian) {
      return res.status(404).json({ success: false, message: 'Guardian record not found' })
    }

    // Email uniqueness check
    if (email) {
      const normalizedEmail = email.trim().toLowerCase()
      const existingEmail = await User.findOne({
        where: {
          email: normalizedEmail,
          id: { [Op.ne]: user.id }
        }
      })
      if (existingEmail) {
        return res.status(400).json({
          success: false,
          message: 'Email is already taken by another user'
        })
      }
      user.email = normalizedEmail
      guardian.email = normalizedEmail
    }

    if (name) {
      user.name = name.trim()
      guardian.name = name.trim()
    }

    t = await sequelize.transaction()

    await user.save({ transaction: t })
    await guardian.save({ transaction: t })

    await t.commit()

    // Activity Log
    await logActivity(req, 'updated_parent_profile', `Updated profile for parent user ID ${user.id}`, {
      userId: user.id,
      email: user.email,
      schoolId: user.schoolId
    })

    res.json({
      success: true,
      profile: formatProfile(req, user, guardian)
    })
  } catch (err) {
    if (t && !t.finished) {
      await t.rollback()
    }
    next(err)
  }
}

// POST /api/parent/profile/avatar
exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded or invalid format/size' })
    }

    const user = await User.findByPk(req.user.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    const guardian = await Guardian.findOne({ where: { userId: user.id } })

    // Clean up previous avatar if it exists
    if (user.avatar) {
      const oldFilename = path.basename(user.avatar)
      const oldPath = path.join(__dirname, '../public/uploads/profile-images', oldFilename)
      // Path traversal check
      if (oldPath.startsWith(path.join(__dirname, '../public/uploads/profile-images')) && fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath)
        } catch (unlinkErr) {
          console.error(`Failed to delete old avatar file ${oldPath}:`, unlinkErr)
        }
      }
    }

    // Save relative URL path to database
    const relativePath = `/uploads/profile-images/${req.file.filename}`
    await user.update({ avatar: relativePath })

    // Activity Log
    await logActivity(req, 'uploaded_parent_avatar', `Uploaded avatar for parent user ID ${user.id}`, {
      userId: user.id,
      email: user.email,
      schoolId: user.schoolId
    })

    const profile = formatProfile(req, user, guardian)

    res.json({
      success: true,
      message: 'Avatar uploaded successfully',
      avatar: profile.avatar,
      avatarUrl: profile.avatarUrl
    })
  } catch (err) {
    next(err)
  }
}

// DELETE /api/parent/profile/avatar
exports.deleteAvatar = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.user.id)
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    // Clean up avatar from filesystem
    if (user.avatar) {
      const filename = path.basename(user.avatar)
      const physicalPath = path.join(__dirname, '../public/uploads/profile-images', filename)
      // Path traversal check
      if (physicalPath.startsWith(path.join(__dirname, '../public/uploads/profile-images')) && fs.existsSync(physicalPath)) {
        try {
          fs.unlinkSync(physicalPath)
        } catch (unlinkErr) {
          console.error(`Failed to delete avatar file ${physicalPath}:`, unlinkErr)
        }
      }
    }

    await user.update({ avatar: null })

    // Activity Log
    await logActivity(req, 'deleted_parent_avatar', `Deleted avatar for parent user ID ${user.id}`, {
      userId: user.id,
      email: user.email,
      schoolId: user.schoolId
    })

    res.json({
      success: true,
      message: 'Avatar removed successfully'
    })
  } catch (err) {
    next(err)
  }
}
