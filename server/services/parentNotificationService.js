const { Op } = require('sequelize')
const { Notification, StudentGuardian, Guardian, User, Student, Class } = require('../models')
const { sendPushNotification } = require('./pushNotificationService')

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
            where: { role: 'parent', status: 'ACTIVE' }
          }
        ]
      }
    ],
    transaction
  })
  return links.map(link => link.Guardian.user.id)
}

/**
 * Resolves all parent user IDs linked to students in the school
 */
async function getSchoolParentUserIds(schoolId, transaction = null) {
  const students = await Student.findAll({
    where: { schoolId, isActive: true },
    attributes: ['id'],
    transaction
  })
  const studentIds = students.map(s => s.id)
  if (studentIds.length === 0) return []

  const links = await StudentGuardian.findAll({
    where: { studentId: studentIds },
    include: [
      {
        model: Guardian,
        required: true,
        include: [
          {
            model: User,
            as: 'user',
            required: true,
            where: { role: 'parent', status: 'ACTIVE' }
          }
        ]
      }
    ],
    transaction
  })
  return Array.from(new Set(links.map(link => link.Guardian.user.id)))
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
 * Create notification if duplicate doesn't exist, and trigger FCM push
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

  const notification = await Notification.create({
    userId,
    schoolId,
    priority,
    category,
    title,
    body,
    actionUrl,
    expiresAt
  }, { transaction })

  // Trigger FCM Push Delivery asynchronously
  sendPushNotification(userId, {
    title,
    body,
    category,
    role: 'parent',
    actionUrl
  }).catch(console.error)

  return notification
}

/**
 * Create notification for a teacher, and trigger FCM push
 */
async function createTeacherAlert({ userId, schoolId, priority, category, title, body, actionUrl, expiresAt, dedupeQuery, transaction }) {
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
      return null
    }
  }

  const notification = await Notification.create({
    userId,
    schoolId,
    priority,
    category,
    title,
    body,
    actionUrl,
    expiresAt
  }, { transaction })

  // Trigger FCM Push Delivery asynchronously
  sendPushNotification(userId, {
    title,
    body,
    category,
    role: 'teacher',
    actionUrl
  }).catch(console.error)

  return notification
}

/**
 * 1. Attendance Alert - Absent (High Priority)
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
    const actionUrl = `/parent/child/${studentId}?tab=attendance`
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
    console.error('[NotificationService] notifyAttendanceAbsent error:', err)
  }
}

/**
 * 2. Attendance Alert - Late (Medium Priority)
 */
exports.notifyAttendanceLate = async ({ studentId, date, status, transaction = null }) => {
  if (status !== 'late') return

  try {
    const student = await Student.findByPk(studentId, { attributes: ['id', 'name', 'schoolId'], transaction })
    if (!student) return

    const parentIds = await getParentUserIds(studentId, transaction)
    if (!parentIds.length) return

    const title = 'Attendance Update'
    const body = `${student.name} was marked late today.`
    const actionUrl = `/parent/child/${studentId}?tab=attendance`
    const expiresAt = getExpiryDate(30)

    await Promise.all(parentIds.map(userId =>
      createParentAlert({
        userId,
        schoolId: student.schoolId,
        priority: 'reminder',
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
    console.error('[NotificationService] notifyAttendanceLate error:', err)
  }
}

/**
 * 3. Behaviour Incident Alert (Negative Behaviour) (High Priority)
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
    const actionUrl = `/parent/child/${studentId}?tab=behaviour`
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
    console.error('[NotificationService] notifyBehaviourIncident error:', err)
  }
}

/**
 * 4. Behaviour Positive Reward (Low Priority)
 */
exports.notifyBehaviourPositive = async ({ studentId, behaviourLogId, preset, kind, weight, transaction = null }) => {
  if (kind !== 'positive') return

  try {
    const student = await Student.findByPk(studentId, { attributes: ['id', 'name', 'schoolId'], transaction })
    if (!student) return

    const parentIds = await getParentUserIds(studentId, transaction)
    if (!parentIds.length) return

    const title = 'Positive Behaviour Reward'
    const body = `${student.name} received a positive behaviour reward for ${preset || 'good conduct'}.`
    const actionUrl = `/parent/child/${studentId}?tab=behaviour`
    const expiresAt = getExpiryDate(90)

    await Promise.all(parentIds.map(userId =>
      createParentAlert({
        userId,
        schoolId: student.schoolId,
        priority: 'info',
        category: 'behaviour',
        title,
        body,
        actionUrl,
        expiresAt,
        dedupeQuery: {
          actionUrl,
          body: { [Op.like]: `%${preset || ''}%` }
        },
        transaction
      })
    ))
  } catch (err) {
    console.error('[NotificationService] notifyBehaviourPositive error:', err)
  }
}

/**
 * 5. Underperformer Alert (High Priority)
 */
exports.notifyUnderperformer = async ({ studentId, dims, transaction = null }) => {
  try {
    const student = await Student.findByPk(studentId, { attributes: ['id', 'name', 'schoolId'], transaction })
    if (!student) return

    const parentIds = await getParentUserIds(studentId, transaction)
    if (!parentIds.length) return

    const title = 'Performance Alert'
    const body = `${student.name} has been flagged below the expected performance threshold.`
    const actionUrl = `/parent/child/${studentId}?tab=academics`
    const expiresAt = getExpiryDate(90)

    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)

    await Promise.all(parentIds.map(userId =>
      createParentAlert({
        userId,
        schoolId: student.schoolId,
        priority: 'urgent',
        category: 'underperformance',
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
    console.error('[NotificationService] notifyUnderperformer error:', err)
  }
}

/**
 * 6. Fee Overdue Alert (High Priority)
 */
exports.notifyFeeOverdue = async ({ studentId, feeId, term, amount, transaction = null }) => {
  try {
    const student = await Student.findByPk(studentId, { attributes: ['id', 'name', 'schoolId'], transaction })
    if (!student) return

    const parentIds = await getParentUserIds(studentId, transaction)
    if (!parentIds.length) return

    const title = 'Fee Overdue Notice'
    const body = `${term} fee of ₹${amount} is overdue for ${student.name}. (Invoice #${feeId})`
    const actionUrl = `/parent/child/${studentId}?tab=fees`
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
    console.error('[NotificationService] notifyFeeOverdue error:', err)
  }
}

/**
 * 7. Fee Payment Reminder (Medium/Low Priority)
 */
exports.notifyFeeReminder = async ({ studentId, feeId, term, amount, transaction = null }) => {
  try {
    const student = await Student.findByPk(studentId, { attributes: ['id', 'name', 'schoolId'], transaction })
    if (!student) return

    const parentIds = await getParentUserIds(studentId, transaction)
    if (!parentIds.length) return

    const title = 'Fee Reminder'
    const body = `Reminder: ${term} fee of ₹${amount} has been issued for ${student.name}.`
    const actionUrl = `/parent/child/${studentId}?tab=fees`
    const expiresAt = getExpiryDate(90)

    await Promise.all(parentIds.map(userId =>
      createParentAlert({
        userId,
        schoolId: student.schoolId,
        priority: 'reminder',
        category: 'fees',
        title,
        body,
        actionUrl,
        expiresAt,
        dedupeQuery: {
          actionUrl,
          body: { [Op.like]: `%${term}%` }
        },
        transaction
      })
    ))
  } catch (err) {
    console.error('[NotificationService] notifyFeeReminder error:', err)
  }
}

/**
 * 8. Assessment Scheduled (Low Priority)
 */
exports.notifyAssessmentScheduled = async ({ classId, assessmentId, title: assessmentTitle, subjectId, dueDate, transaction = null }) => {
  try {
    // Resolve all students in the class
    const students = await Student.findAll({
      where: { classId, isActive: true },
      include: [
        {
          model: Guardian,
          as: 'guardians',
          required: true,
          include: [
            {
              model: User,
              as: 'user',
              required: true,
              where: { role: 'parent', status: 'ACTIVE' }
            }
          ]
        }
      ],
      transaction
    })

    const title = 'New Assessment Scheduled'
    const expiresAt = getExpiryDate(14)

    for (const student of students) {
      const body = `${student.name} has a new assessment scheduled: ${assessmentTitle} (${subjectId}).`
      const actionUrl = `/parent/child/${student.id}?tab=academics`

      for (const guardian of student.guardians) {
        if (guardian.user) {
          await createParentAlert({
            userId: guardian.user.id,
            schoolId: student.schoolId,
            priority: 'info',
            category: 'assessment',
            title,
            body,
            actionUrl,
            expiresAt,
            dedupeQuery: {
              actionUrl,
              body: { [Op.like]: `%${assessmentTitle}%` }
            },
            transaction
          })
        }
      }
    }
  } catch (err) {
    console.error('[NotificationService] notifyAssessmentScheduled error:', err)
  }
}

/**
 * 9. Assessment Result Published (High Priority)
 */
exports.notifyResultPublished = async ({ studentId, assessmentId, score, maxMarks, subjectId, title: assessmentTitle, transaction = null }) => {
  try {
    const student = await Student.findByPk(studentId, { attributes: ['id', 'name', 'schoolId'], transaction })
    if (!student) return

    const parentIds = await getParentUserIds(studentId, transaction)
    if (!parentIds.length) return

    const title = 'Assessment Results Published'
    const body = `Results are out for ${student.name}'s assessment: ${assessmentTitle || subjectId}. Score: ${score}/${maxMarks}.`
    const actionUrl = `/parent/child/${studentId}?tab=academics`
    const expiresAt = getExpiryDate(90)

    await Promise.all(parentIds.map(userId =>
      createParentAlert({
        userId,
        schoolId: student.schoolId,
        priority: 'parent',
        category: 'result',
        title,
        body,
        actionUrl,
        expiresAt,
        dedupeQuery: {
          actionUrl,
          body: { [Op.like]: `%${assessmentTitle || subjectId}%` }
        },
        transaction
      })
    ))
  } catch (err) {
    console.error('[NotificationService] notifyResultPublished error:', err)
  }
}

/**
 * 10. Notice Created (Targeted or Emergency)
 */
exports.notifyNoticeCreated = async ({ schoolId, noticeId, title: noticeTitle, body: noticeBody, priority, audience, transaction = null }) => {
  try {
    const isEmergency = priority === 'urgent'
    const category = 'notice'
    const expiresAt = getExpiryDate(60)

    // 1. Resolve Target Audiences
    let notifyParents = false
    let notifyTeachers = false

    if (isEmergency) {
      notifyParents = true
      notifyTeachers = true
    } else {
      const aud = (audience || '').toUpperCase()
      if (aud === 'ALL') {
        notifyParents = true
        notifyTeachers = true
      } else if (aud === 'PARENTS') {
        notifyParents = true
        notifyTeachers = false
      } else if (aud === 'TEACHERS' || aud === 'ALL STAFFS') {
        notifyParents = false
        notifyTeachers = true
      } else {
        // Fallback/Backward compatibility for older categories
        const lowerAud = aud.toLowerCase()
        if (lowerAud === 'all' || lowerAud === 'parents' || lowerAud === 'students & parents' || lowerAud === 'all parents' || lowerAud === 'parents & students') {
          notifyParents = true
        }
        if (lowerAud === 'all' || lowerAud === 'teachers' || lowerAud === 'all teachers' || lowerAud === 'class teachers' || lowerAud === 'all staff' || lowerAud === 'all staffs' || lowerAud === 'staff') {
          notifyTeachers = true
        }
      }
    }

    const title = isEmergency ? `EMERGENCY NOTICE: ${noticeTitle}` : `New Notice: ${noticeTitle}`
    const body = noticeBody || `A new notice has been posted.`

    // 2. Deliver to Parents
    if (notifyParents) {
      const parentUserIds = await getSchoolParentUserIds(schoolId, transaction)
      const actionUrl = '/parent/notifications'

      await Promise.all(parentUserIds.map(userId =>
        createParentAlert({
          userId,
          schoolId,
          priority: isEmergency ? 'urgent' : 'info',
          category,
          title,
          body,
          actionUrl,
          expiresAt,
          dedupeQuery: {
            actionUrl,
            body: { [Op.like]: `%${noticeTitle}%` }
          },
          transaction
        })
      ))
    }

    // 3. Deliver to Teachers
    if (notifyTeachers) {
      const teachers = await User.findAll({
        where: { schoolId, role: 'teacher', status: 'ACTIVE' },
        attributes: ['id'],
        transaction
      })
      const teacherIds = teachers.map(t => t.id)
      const actionUrl = '/notifications'

      await Promise.all(teacherIds.map(userId =>
        createTeacherAlert({
          userId,
          schoolId,
          priority: isEmergency ? 'urgent' : 'info',
          category,
          title,
          body,
          actionUrl,
          expiresAt,
          dedupeQuery: {
            actionUrl,
            body: { [Op.like]: `%${noticeTitle}%` }
          },
          transaction
        })
      ))
    }
  } catch (err) {
    console.error('[NotificationService] notifyNoticeCreated error:', err)
  }
}
