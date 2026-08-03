const { Notice, User, UserNoticeRead, Guardian, StudentGuardian, Student } = require('../models')
const { Op } = require('sequelize')
const { sequelize } = require('../config/db')

exports.list = async (req, res, next) => {
  try {
    let schoolId = req.user.role === 'superadmin'
      ? (req.query.schoolId ? Number(req.query.schoolId) : req.user.schoolId)
      : req.user.schoolId

    if (req.user.role === 'parent') {
      const guardian = await Guardian.findOne({ where: { userId: req.user.id } })
      if (guardian) {
        const link = await StudentGuardian.findOne({
          where: { guardianId: guardian.id },
          include: [{ model: Student, where: { isActive: true }, required: true }]
        })
        if (link && link.Student) {
          schoolId = link.Student.schoolId
        }
      }
    }

    if (!schoolId) return res.status(400).json({ success: false, message: 'No school assigned' })

    const userId = req.user.id
    const where = { schoolId, isActive: true }

    if (req.user.role === 'parent') {
      where.audience = {
        [Op.in]: [
          'ALL', 'PARENTS',
          'Parents', 'All', 'All parents', 'Students & Parents', 'parents', 'all', 'all parents', 'students & parents'
        ]
      }
    } else if (req.user.role === 'teacher') {
      where.audience = {
        [Op.in]: [
          'ALL', 'TEACHERS', 'ALL STAFFS',
          'Teachers', 'All', 'All teachers', 'teachers', 'all', 'all teachers', 'All staff', 'all staff', 'all staffs'
        ]
      }
    }

    const notices = await Notice.findAll({
      where,
      include: [
        { model: User, as: 'author', attributes: ['id', 'name'], required: false },
        {
          model: UserNoticeRead,
          where: { userId },
          required: false
        }
      ],
      order: [['createdAt', 'DESC']],
      limit: 50,
    })

    const data = notices.map(notice => {
      const plain = notice.get({ plain: true })
      plain.type = 'notice'
      plain.isRead = plain.UserNoticeReads && plain.UserNoticeReads.length > 0
      delete plain.UserNoticeReads
      return plain
    })

    res.json({ success: true, data })
  } catch (err) { next(err) }
}

exports.create = async (req, res, next) => {
  try {
    const schoolId = req.user.role === 'superadmin'
      ? (req.body.schoolId || req.user.schoolId)
      : req.user.schoolId
    if (!schoolId) return res.status(400).json({ success: false, message: 'No school assigned' })

    const { title, body, priority, audience, expiresAt } = req.body
    if (!title?.trim()) return res.status(400).json({ success: false, message: 'Title is required' })

    const notice = await Notice.create({
      schoolId,
      title: title.trim(),
      body: body?.trim() || null,
      priority: priority || 'info',
      audience: audience || 'ALL',
      createdBy: req.user.id,
      expiresAt: expiresAt || null,
      isActive: true,
    })

    // Trigger Notice Created parent/teacher push alerts
    try {
      const { notifyNoticeCreated } = require('../services/parentNotificationService')
      await notifyNoticeCreated({
        schoolId: notice.schoolId,
        noticeId: notice.id,
        title: notice.title,
        body: notice.body,
        priority: notice.priority,
        audience: notice.audience
      })
    } catch (err) {
      console.error('Failed to trigger notice created notification:', err)
    }

    const plain = notice.get({ plain: true })
    plain.type = 'notice'
    plain.isRead = false

    res.status(201).json({ success: true, data: plain })
  } catch (err) { next(err) }
}

exports.remove = async (req, res, next) => {
  try {
    const notice = await Notice.findByPk(req.params.id)
    if (!notice) return res.status(404).json({ success: false, message: 'Notice not found' })
    if (notice.schoolId !== req.user.schoolId && req.user.role !== 'superadmin') {
      return res.status(403).json({ success: false, message: 'Forbidden' })
    }
    await notice.update({ isActive: false })
    res.json({ success: true, message: 'Notice removed' })
  } catch (err) { next(err) }
}

exports.markRead = async (req, res, next) => {
  try {
    const noticeId = req.params.id
    const userId = req.user.id

    const notice = await Notice.findByPk(noticeId)
    if (!notice) return res.status(404).json({ success: false, message: 'Notice not found' })

    await UserNoticeRead.findOrCreate({
      where: { userId, noticeId },
      defaults: { readAt: new Date() }
    })

    res.json({ success: true })
  } catch (err) { next(err) }
}

exports.markAllRead = async (req, res, next) => {
  try {
    const userId = req.user.id
    let schoolId = req.user.schoolId

    if (req.user.role === 'parent') {
      const guardian = await Guardian.findOne({ where: { userId: req.user.id } })
      if (guardian) {
        const link = await StudentGuardian.findOne({
          where: { guardianId: guardian.id },
          include: [{ model: Student, where: { isActive: true }, required: true }]
        })
        if (link && link.Student) {
          schoolId = link.Student.schoolId
        }
      }
    }

    if (!schoolId) return res.status(400).json({ success: false, message: 'No school assigned' })

    const where = {
      schoolId,
      isActive: true,
      id: {
        [Op.notIn]: sequelize.literal(`(SELECT noticeId FROM user_notice_reads WHERE userId = ${userId})`)
      }
    }

    if (req.user.role === 'parent') {
      where.audience = {
        [Op.in]: [
          'ALL', 'PARENTS',
          'Parents', 'All', 'All parents', 'Students & Parents', 'parents', 'all', 'all parents', 'students & parents'
        ]
      }
    } else if (req.user.role === 'teacher') {
      where.audience = {
        [Op.in]: [
          'ALL', 'TEACHERS', 'ALL STAFFS',
          'Teachers', 'All', 'All teachers', 'teachers', 'all', 'all teachers', 'All staff', 'all staff', 'all staffs'
        ]
      }
    }

    const unreadNotices = await Notice.findAll({
      where,
      attributes: ['id']
    })

    if (unreadNotices.length > 0) {
      const records = unreadNotices.map(n => ({
        userId,
        noticeId: n.id,
        readAt: new Date()
      }))
      await UserNoticeRead.bulkCreate(records, { ignoreDuplicates: true })
    }

    res.json({ success: true })
  } catch (err) { next(err) }
}

exports.getUnreadCount = async (req, res, next) => {
  try {
    const userId = req.user.id
    let schoolId = req.user.schoolId

    if (req.user.role === 'parent') {
      const guardian = await Guardian.findOne({ where: { userId: req.user.id } })
      if (guardian) {
        const link = await StudentGuardian.findOne({
          where: { guardianId: guardian.id },
          include: [{ model: Student, where: { isActive: true }, required: true }]
        })
        if (link && link.Student) {
          schoolId = link.Student.schoolId
        }
      }
    }

    if (!schoolId) return res.status(400).json({ success: false, message: 'No school assigned' })

    const where = {
      schoolId,
      isActive: true,
      id: {
        [Op.notIn]: sequelize.literal(`(SELECT noticeId FROM user_notice_reads WHERE userId = ${userId})`)
      }
    }

    if (req.user.role === 'parent') {
      where.audience = {
        [Op.in]: [
          'ALL', 'PARENTS',
          'Parents', 'All', 'All parents', 'Students & Parents', 'parents', 'all', 'all parents', 'students & parents'
        ]
      }
    } else if (req.user.role === 'teacher') {
      where.audience = {
        [Op.in]: [
          'ALL', 'TEACHERS', 'ALL STAFFS',
          'Teachers', 'All', 'All teachers', 'teachers', 'all', 'all teachers', 'All staff', 'all staff', 'all staffs'
        ]
      }
    }

    const count = await Notice.count({ where })
    res.json({ success: true, count })
  } catch (err) { next(err) }
}
