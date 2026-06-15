const { Op } = require('sequelize')
const { Notification, StudentGuardian, Guardian, User, Student } = require('../models')

/**
 * Resolves all parent user IDs linked to the given student
 */
async function getParentUserIds(studentId, transaction = null) {
  const links = await StudentGuardian.findAll({
    where: { studentId },
    include: [
      {
        model: Guardian,
        required: true,
        include: [
          {
            model: User,
            as: 'user',
            required: true,
            where: { role: 'parent', isActive: true }
          }
        ]
      }
    ],
    transaction
  })
  return links.map(link => link.Guardian.user.id)
}

/**
 * Helper to calculate expiresAt date based on days limit
 */
function getExpiryDate(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date
}

/**
 * Create notification if duplicate doesn't exist
 */
async function createParentAlert({ userId, schoolId, priority, category, title, body, actionUrl, expiresAt, dedupeQuery, transaction }) {
  if (dedupeQuery) {
    const existing = await Notification.findOne({
      where: {
        userId,
        category,
        ...dedupeQuery
      },
      transaction
    })
    if (existing) {
      // Duplicate alert prevented
      return null
    }
  }

  return await Notification.create({
    userId,
    schoolId,
    priority,
    category,
    title,
    body,
    actionUrl,
    expiresAt
  }, { transaction })
}

/**
 * 1. Attendance Alert (absent status only)
 */
exports.notifyAttendanceAbsent = async ({ studentId, date, status, transaction = null }) => {
  if (status !== 'absent') return

  try {
    const student = await Student.findByPk(studentId, { attributes: ['id', 'name', 'schoolId'], transaction })
    if (!student) return

    const parentIds = await getParentUserIds(studentId, transaction)
    if (!parentIds.length) return

    const title = 'Attendance Alert'
    const body = `${student.name} was marked absent today.`
    const actionUrl = `/parent/child/${studentId}/attendance`
    const expiresAt = getExpiryDate(30)

    await Promise.all(parentIds.map(userId =>
      createParentAlert({
        userId,
        schoolId: student.schoolId,
        priority: 'parent',
        category: 'attendance',
        title,
        body,
        actionUrl,
        expiresAt,
        dedupeQuery: {
          actionUrl,
          body: { [Op.like]: `%${date}%` }
        },
        transaction
      })
    ))
  } catch (err) {
    console.error('[ParentNotificationService] notifyAttendanceAbsent error:', err)
  }
}

/**
 * 2. Behaviour Incident Alert (kind === 'negative' and weight <= -5)
 */
exports.notifyBehaviourIncident = async ({ studentId, behaviourLogId, preset, kind, weight, transaction = null }) => {
  if (kind !== 'negative' || weight > -5) return

  try {
    const student = await Student.findByPk(studentId, { attributes: ['id', 'name', 'schoolId'], transaction })
    if (!student) return

    const parentIds = await getParentUserIds(studentId, transaction)
    if (!parentIds.length) return

    const title = 'Behaviour Alert'
    const body = `Negative behaviour was recorded for ${student.name}. (Incident #${behaviourLogId})`
    const actionUrl = `/parent/child/${studentId}/behaviour`
    const expiresAt = getExpiryDate(90)

    await Promise.all(parentIds.map(userId =>
      createParentAlert({
        userId,
        schoolId: student.schoolId,
        priority: 'parent',
        category: 'behaviour',
        title,
        body,
        actionUrl,
        expiresAt,
        dedupeQuery: {
          actionUrl,
          body: { [Op.like]: `%Incident #${behaviourLogId}%` }
        },
        transaction
      })
    ))
  } catch (err) {
    console.error('[ParentNotificationService] notifyBehaviourIncident error:', err)
  }
}

/**
 * 3. Underperformer Alert
 */
exports.notifyUnderperformer = async ({ studentId, dims, transaction = null }) => {
  try {
    const student = await Student.findByPk(studentId, { attributes: ['id', 'name', 'schoolId'], transaction })
    if (!student) return

    const parentIds = await getParentUserIds(studentId, transaction)
    if (!parentIds.length) return

    const title = 'Performance Alert'
    const body = `${student.name} has been flagged below the expected performance threshold.`
    const actionUrl = `/parent/child/${studentId}/dashboard`
    const expiresAt = getExpiryDate(90)

    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)

    await Promise.all(parentIds.map(userId =>
      createParentAlert({
        userId,
        schoolId: student.schoolId,
        priority: 'urgent',
        category: 'underperformer',
        title,
        body,
        actionUrl,
        expiresAt,
        dedupeQuery: {
          actionUrl,
          createdAt: { [Op.gte]: startOfDay }
        },
        transaction
      })
    ))
  } catch (err) {
    console.error('[ParentNotificationService] notifyUnderperformer error:', err)
  }
}

/**
 * 4. Fee Overdue Alert
 */
exports.notifyFeeOverdue = async ({ studentId, feeId, term, amount, transaction = null }) => {
  try {
    const student = await Student.findByPk(studentId, { attributes: ['id', 'name', 'schoolId'], transaction })
    if (!student) return

    const parentIds = await getParentUserIds(studentId, transaction)
    if (!parentIds.length) return

    const title = 'Fee Overdue'
    const body = `${term} fee of ₹${amount} is overdue for ${student.name}. (Invoice #${feeId})`
    const actionUrl = `/parent/child/${studentId}/fees`
    const expiresAt = getExpiryDate(90)

    await Promise.all(parentIds.map(userId =>
      createParentAlert({
        userId,
        schoolId: student.schoolId,
        priority: 'parent',
        category: 'fees',
        title,
        body,
        actionUrl,
        expiresAt,
        dedupeQuery: {
          actionUrl,
          body: { [Op.like]: `%Invoice #${feeId}%` }
        },
        transaction
      })
    ))
  } catch (err) {
    console.error('[ParentNotificationService] notifyFeeOverdue error:', err)
  }
}
