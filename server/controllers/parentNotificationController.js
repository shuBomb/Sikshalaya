const { Notification, Notice, UserNoticeRead, Guardian, StudentGuardian, Student } = require('../models')
const { Op } = require('sequelize')
const { sequelize } = require('../config/db')

/**
 * GET /api/parent/notifications
 * Get informational list of notifications for the authenticated parent with pagination
 */
exports.list = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1
    const limit = parseInt(req.query.limit, 10) || 20
    const offset = (page - 1) * limit

    const where = {
      userId: req.user.id,
      [Op.or]: [
        { expiresAt: null },
        { expiresAt: { [Op.gt]: new Date() } }
      ]
    }

    // Optional studentId filter parsing actionUrl (e.g. /child/:studentId)
    if (req.query.studentId) {
      where.actionUrl = {
        [Op.like]: `%/child/${req.query.studentId}%`
      }
    }

    const { rows, count } = await Notification.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
      limit,
      offset
    })

    const notificationsWithType = rows.map(n => {
      const plain = n.get({ plain: true })
      plain.type = 'notification'
      plain.isRead = plain.read
      return plain
    })

    res.json({
      success: true,
      page,
      limit,
      total: count,
      notifications: notificationsWithType
    })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/parent/notifications/unread-count
 * Get count of unread and active notifications and notices for mobile badge display
 */
exports.getUnreadCount = async (req, res, next) => {
  try {
    const parentUserId = req.user.id
    let schoolId = req.user.schoolId

    const guardian = await Guardian.findOne({ where: { userId: parentUserId } })
    if (guardian) {
      const link = await StudentGuardian.findOne({
        where: { guardianId: guardian.id },
        include: [{ model: Student, where: { isActive: true }, required: true }]
      })
      if (link && link.Student) {
        schoolId = link.Student.schoolId
      }
    }

    const notifications = await Notification.count({
      where: {
        userId: parentUserId,
        read: false,
        [Op.or]: [
          { expiresAt: null },
          { expiresAt: { [Op.gt]: new Date() } }
        ]
      }
    })

    const notices = await Notice.count({
      where: {
        schoolId,
        isActive: true,
        audience: {
          [Op.in]: [
            'ALL', 'PARENTS',
            'Parents', 'All', 'All parents', 'Students & Parents', 'parents', 'all', 'all parents', 'students & parents'
          ]
        },
        id: {
          [Op.notIn]: sequelize.literal(`(SELECT noticeId FROM user_notice_reads WHERE userId = ${parentUserId})`)
        }
      }
    })

    const total = notifications + notices

    res.json({
      success: true,
      notifications,
      notices,
      total,
      count: total
    })
  } catch (err) {
    next(err)
  }
}
