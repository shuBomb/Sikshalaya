const { Notification } = require('../models')
const { Op } = require('sequelize')

exports.list = async (req, res) => {
  const { priority, unreadOnly } = req.query
  const where = { userId: req.user.id }
  if (priority) where.priority = priority
  if (unreadOnly === 'true') where.read = false
  where[Op.or] = [{ expiresAt: null }, { expiresAt: { [Op.gt]: new Date() } }]

  const notifications = await Notification.findAll({
    where, order: [['createdAt','DESC']], limit: 50,
  })
  const mapped = notifications.map(n => {
    const plain = n.get({ plain: true })
    plain.type = 'notification'
    plain.isRead = plain.read
    return plain
  })
  res.json({ success: true, data: mapped })
}

exports.markRead = async (req, res) => {
  const n = await Notification.findOne({ where: { id: req.params.id, userId: req.user.id } })
  if (!n) return res.status(404).json({ success: false, message: 'Not found' })
  await n.update({ read: true, readAt: new Date() })
  res.json({ success: true })
}

exports.markAllRead = async (req, res) => {
  await Notification.update(
    { read: true, readAt: new Date() },
    { where: { userId: req.user.id, read: false } }
  )
  res.json({ success: true })
}

exports.registerToken = async (req, res) => {
  const { token, deviceType, deviceId } = req.body
  if (!token) {
    return res.status(400).json({ success: false, message: 'FCM token is required' })
  }

  const { DeviceToken } = require('../models')

  // Support same-device user switching using upsert
  const [deviceToken, created] = await DeviceToken.upsert({
    userId: req.user.id,
    token: token,
    deviceType: deviceType,
    deviceId: deviceId,
    isActive: true,
    lastUsedAt: new Date()
  })

  res.json({ success: true, data: deviceToken })
}

exports.unregisterToken = async (req, res) => {
  const { token } = req.body
  if (!token) {
    return res.status(400).json({ success: false, message: 'FCM token is required' })
  }

  const { DeviceToken } = require('../models')

  await DeviceToken.update(
    { isActive: false, userId: null },
    { where: { token: token } }
  )

  res.json({ success: true })
}

