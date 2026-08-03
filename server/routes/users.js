const express = require('express')
const router = express.Router()
const { protect, authorize } = require('../middleware/auth')
const { userRules } = require('../middleware/validate')
const { User, School } = require('../models')
const { Op, sequelize } = require('../models').sequelize ? require('../models') : { Op: require('sequelize').Op, sequelize: require('../config/db').sequelize }
const crypto = require('crypto')

router.use(protect)

router.get('/', authorize('superadmin','principal'), async (req, res, next) => {
  try {
    const { role, schoolId, search, status, isActive } = req.query
    const where = {}
    if (role) where.role = role
    if (schoolId) where.schoolId = schoolId
    if (req.user.role === 'principal') where.schoolId = req.user.schoolId

    if (status) {
      where.status = status
    } else if (isActive !== undefined) {
      where.status = (isActive === 'true' || isActive === true) ? 'ACTIVE' : 'INACTIVE'
    } else {
      // Hide archived users by default
      where.status = { [Op.ne]: 'ARCHIVED' }
    }

    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
      ]
    }

    const users = await User.findAll({
      where,
      attributes: { exclude: ['password'] },
      include: [{ model: School, as: 'School', attributes: ['id','name','city'], foreignKey: 'schoolId', required: false }],
      order: [['name','ASC']],
    })
    res.json({ success: true, data: users })
  } catch (err) {
    next(err)
  }
})

router.post('/', authorize('superadmin'), userRules, async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const { name, email, role, schoolId, password, status } = req.body
    const existing = await User.findOne({ where: { email }, transaction: t })
    if (existing) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Email already exists' })
    }

    const targetStatus = status || 'ACTIVE'

    // Strict validation: Only one active principal per branch
    if (role === 'principal' && targetStatus === 'ACTIVE' && schoolId) {
      const existingActivePrincipal = await User.findOne({
        where: { schoolId, role: 'principal', status: 'ACTIVE' },
        transaction: t,
        lock: t.LOCK.UPDATE
      })
      if (existingActivePrincipal) {
        await t.rollback()
        return res.status(400).json({ success: false, message: 'This school branch already has an active principal.' })
      }
    }

    // Generate a secure random password instead of using a hardcoded default if not provided
    const tempPassword = password || (crypto.randomBytes(8).toString('hex').slice(0, 12) +
      String.fromCharCode(65 + Math.floor(Math.random() * 26)) + '!')

    const user = await User.create({
      name,
      email,
      password: tempPassword,
      role,
      schoolId: schoolId || null,
      status: targetStatus
    }, { transaction: t })

    if (schoolId && role === 'principal' && targetStatus === 'ACTIVE') {
      await School.update({ principalId: user.id }, { where: { id: schoolId }, transaction: t })
    }

    await t.commit()

    const { logActivity } = require('../services/activityService')
    await logActivity(req, 'invited', `${role} ${name}`, { schoolId, principalId: user.id, newStatus: targetStatus })

    res.status(201).json({
      success: true,
      data: { ...user.toJSON(), password: undefined },
      tempPassword: password ? undefined : tempPassword,
    })
  } catch (err) {
    if (t && !t.finished) await t.rollback()
    next(err)
  }
})

router.put('/:id', authorize('superadmin','principal'), async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const user = await User.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE })
    if (!user) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'User not found' })
    }

    const { password, status, schoolId, ...rest } = req.body
    const nextStatus = status !== undefined ? status : user.status
    const nextSchoolId = schoolId !== undefined ? schoolId : user.schoolId

    // Strict validation: Only one active principal per branch
    if (user.role === 'principal' && nextStatus === 'ACTIVE' && nextSchoolId) {
      const existingActivePrincipal = await User.findOne({
        where: {
          schoolId: nextSchoolId,
          role: 'principal',
          status: 'ACTIVE',
          id: { [Op.ne]: user.id }
        },
        transaction: t,
        lock: t.LOCK.UPDATE
      })
      if (existingActivePrincipal) {
        await t.rollback()
        return res.status(400).json({ success: false, message: 'This school branch already has an active principal.' })
      }
    }

    const previousStatus = user.status
    const previousSchoolId = user.schoolId

    const updateData = { ...rest, status: nextStatus, schoolId: nextSchoolId }
    if (password) updateData.password = password

    await user.update(updateData, { transaction: t })

    // Handle school references & repair inconsistent assignments
    if (user.role === 'principal') {
      if (nextStatus === 'ACTIVE') {
        if (nextSchoolId) {
          await School.update({ principalId: user.id }, { where: { id: nextSchoolId }, transaction: t })
        }
        // Remove principalId from other schools referencing this principal
        await School.update({ principalId: null }, {
          where: {
            principalId: user.id,
            id: { [Op.ne]: nextSchoolId || 0 }
          },
          transaction: t
        })
      } else if (nextStatus === 'INACTIVE' || nextStatus === 'ARCHIVED') {
        // Clear reference
        await School.update({ principalId: null }, {
          where: { principalId: user.id },
          transaction: t
        })
      }
    }

    await t.commit()

    const { logActivity } = require('../services/activityService')
    if (previousStatus !== nextStatus) {
      await logActivity(req, nextStatus === 'ACTIVE' ? 'activated' : 'deactivated', `${user.role} ${user.name}`, {
        schoolId: nextSchoolId,
        principalId: user.id,
        previousStatus,
        newStatus: nextStatus
      })
    }

    res.json({ success: true, data: { ...user.toJSON(), password: undefined } })
  } catch (err) {
    if (t && !t.finished) await t.rollback()
    next(err)
  }
})

router.delete('/:id', authorize('superadmin'), async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const user = await User.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE })
    if (!user) {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'User not found' })
    }
    if (user.id === req.user.id) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Cannot delete yourself' })
    }

    const previousStatus = user.status
    await user.update({ status: 'INACTIVE' }, { transaction: t })

    if (user.role === 'principal') {
      await School.update({ principalId: null }, {
        where: { principalId: user.id },
        transaction: t
      })
    }

    await t.commit()

    const { logActivity } = require('../services/activityService')
    await logActivity(req, 'deactivated', `${user.role} ${user.name}`, {
      schoolId: user.schoolId,
      principalId: user.id,
      previousStatus,
      newStatus: 'INACTIVE'
    })

    res.json({ success: true, message: 'User deactivated' })
  } catch (err) {
    if (t && !t.finished) await t.rollback()
    next(err)
  }
})

// GET /api/users/:id/archive-preview
router.get('/:id/archive-preview', authorize('superadmin'), async (req, res, next) => {
  try {
    const { canArchivePrincipal } = require('../services/deleteValidationService')
    const result = await canArchivePrincipal(req.params.id)
    res.json({ success: true, data: result })
  } catch (err) {
    next(err)
  }
})

// PATCH /api/users/:id/archive
router.patch('/:id/archive', authorize('superadmin'), async (req, res, next) => {
  const { DeviceToken } = require('../models')
  const { canArchivePrincipal } = require('../services/deleteValidationService')
  const t = await sequelize.transaction()

  try {
    const validation = await canArchivePrincipal(req.params.id, { transaction: t })
    if (!validation.canArchive) {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Cannot archive principal due to validation blockers', blockers: validation.blockers })
    }

    const user = await User.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE })
    const previousStatus = user.status

    await user.update({
      status: 'ARCHIVED',
      archivedAt: new Date(),
      archivedBy: req.user.id
    }, { transaction: t })

    await School.update({ principalId: null }, {
      where: { principalId: user.id },
      transaction: t
    })

    await DeviceToken.destroy({
      where: { userId: user.id },
      transaction: t
    })

    await t.commit()

    const { logActivity } = require('../services/activityService')
    await logActivity(req, 'archived', `${user.role} ${user.name}`, {
      schoolId: user.schoolId,
      schoolName: validation.schoolInfo?.name || '',
      principalId: user.id,
      principalName: user.name,
      previousStatus,
      newStatus: 'ARCHIVED',
      archivedBy: req.user.id
    })

    res.json({ success: true, message: 'Principal successfully archived' })
  } catch (err) {
    if (t && !t.finished) await t.rollback()
    next(err)
  }
})

// PATCH /api/users/:id/restore
router.patch('/:id/restore', authorize('superadmin'), async (req, res, next) => {
  const t = await sequelize.transaction()
  try {
    const user = await User.findByPk(req.params.id, { transaction: t, lock: t.LOCK.UPDATE })
    if (!user || user.role !== 'principal') {
      await t.rollback()
      return res.status(404).json({ success: false, message: 'Principal not found' })
    }
    if (user.status !== 'ARCHIVED') {
      await t.rollback()
      return res.status(400).json({ success: false, message: 'Only archived principals can be restored.' })
    }

    let schoolName = ''
    if (user.schoolId) {
      const school = await School.findByPk(user.schoolId, { transaction: t })
      if (!school) {
        await t.rollback()
        return res.status(400).json({ success: false, message: 'Assigned school branch no longer exists. Please reassign first.' })
      }
      schoolName = school.name
    }

    const previousStatus = user.status
    // Restore to INACTIVE status
    await user.update({
      status: 'INACTIVE',
      restoredAt: new Date(),
      restoredBy: req.user.id
    }, { transaction: t })

    await t.commit()

    const { logActivity } = require('../services/activityService')
    await logActivity(req, 'restored', `${user.role} ${user.name}`, {
      schoolId: user.schoolId,
      schoolName,
      principalId: user.id,
      principalName: user.name,
      previousStatus,
      newStatus: 'INACTIVE',
      restoredBy: req.user.id
    })

    res.json({ success: true, message: 'Principal successfully restored to Inactive status', data: { ...user.toJSON(), password: undefined } })
  } catch (err) {
    if (t && !t.finished) await t.rollback()
    next(err)
  }
})

module.exports = router
