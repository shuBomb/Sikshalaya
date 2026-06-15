const { Notification } = require('../models')
const { Op } = require('sequelize')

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

    res.json({
      success: true,
      page,
      limit,
      total: count,
      notifications: rows
    })
  } catch (err) {
    next(err)
  }
}

/**
 * GET /api/parent/notifications/unread-count
 * Get count of unread and active notifications for mobile badge display
 */
exports.getUnreadCount = async (req, res, next) => {
  try {
    const count = await Notification.count({
      where: {
        userId: req.user.id,
        read: false,
        [Op.or]: [
          { expiresAt: null },
          { expiresAt: { [Op.gt]: new Date() } }
        ]
      }
    })

    res.json({
      success: true,
      count
    })
  } catch (err) {
    next(err)
  }
}
