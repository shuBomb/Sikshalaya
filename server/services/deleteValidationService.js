const { Student, Teacher, User, Guardian, StudentGuardian, Class, Attendance, Mark, Fee, BehaviourLog, SchoolSettings, Assessment } = require('../models')
const { Op } = require('sequelize')

/**
 * Checks if a student can be deleted/deactivated and identifies blockers/warnings.
 * @param {number|string} studentId 
 * @param {object} [options]
 * @returns {Promise<{attendanceCount: number, marksCount: number, feesCount: number, behaviourCount: number, guardianLinksCount: number}>}
 */
async function canDeleteStudent(studentId, options = {}) {
  // 1. Check Attendance (scan JSON records)
  const { sequelize } = require('../config/db')
  const attCount = await Attendance.count({
    where: sequelize.literal(
      `records LIKE '%"studentId":${studentId}%' OR ` +
      `records LIKE '%"studentId":"${studentId}"%' OR ` +
      `records LIKE '%"studentId": ${studentId}%' OR ` +
      `records LIKE '%"studentId": "${studentId}"%'`
    ),
    ...options
  })

  // 2. Check Marks
  const marksCount = await Mark.count({ where: { studentId }, ...options })

  // 3. Check Fees
  const feesCount = await Fee.count({ where: { studentId }, ...options })

  // 4. Check Behaviour Logs
  const behaviourCount = await BehaviourLog.count({ where: { studentId }, ...options })

  // 5. Check Guardian Links
  const guardianLinksCount = await StudentGuardian.count({ where: { studentId }, ...options })

  return {
    attendanceCount: attCount,
    marksCount,
    feesCount,
    behaviourCount,
    guardianLinksCount
  }
}

/**
 * Checks if a teacher can be deactivated.
 * @param {number|string} teacherId 
 * @param {object} [options]
 * @returns {Promise<{canDeactivate: boolean, assignedClasses: any[], blockers: string[]}>}
 */
async function canDeactivateTeacher(teacherId, options = {}) {
  const teacher = await Teacher.findByPk(teacherId, { attributes: ['id', 'schoolId'], ...options })
  if (!teacher) {
    return {
      canDeactivate: true,
      assignedClasses: [],
      blockers: []
    }
  }

  // Get active academic year for this school
  const settings = await SchoolSettings.findOne({
    where: { schoolId: teacher.schoolId },
    attributes: ['academicYear'],
    ...options
  })
  const currentYear = settings ? settings.academicYear : '2025-26'

  // Block only if assigned in the active academic year
  const assignedClasses = await Class.findAll({
    where: {
      classTeacherId: teacherId,
      academicYear: currentYear
    },
    attributes: ['id', 'name', 'section', 'academicYear'],
    ...options
  })

  const blockers = []
  if (assignedClasses.length > 0) {
    blockers.push(`Teacher is currently assigned to Class ${assignedClasses.map(c => `${c.name}-${c.section}`).join(', ')} in current academic year (${currentYear}). Reassign class teacher duties first.`)
  }

  return {
    canDeactivate: blockers.length === 0,
    assignedClasses,
    blockers
  }
}

/**
 * Checks if a class can be deleted.
 * @param {number|string} classId 
 * @param {object} [options]
 * @returns {Promise<{studentCount: number, attendanceCount: number, assessmentCount: number}>}
 */
async function canDeleteClass(classId, options = {}) {
  const cls = await Class.findByPk(classId, options)
  if (!cls) {
    return {
      studentCount: 0,
      attendanceCount: 0,
      assessmentCount: 0
    }
  }

  const studentCount = await Student.count({ where: { classId }, ...options })
  const attendanceCount = await Attendance.count({ where: { classId }, ...options })

  const actualNum = parseInt(cls.name.replace(/\D/g, ''), 10) || 0
  const assessmentCount = await Assessment.count({
    where: {
      schoolId: cls.schoolId,
      classNum: actualNum,
      section: cls.section
    },
    ...options
  })

  return {
    studentCount,
    attendanceCount,
    assessmentCount
  }
}

/**
 * Checks if a principal can be archived and collects operational impact details.
 * @param {number|string} principalId 
 * @param {object} [options]
 * @returns {Promise<{canArchive: boolean, blockers: string[], warnings: string[], stats: object, schoolInfo: object}>}
 */
async function canArchivePrincipal(principalId, options = {}) {
  const { Notice, TeacherPerformanceLog, DeviceToken, School } = require('../models')
  const user = await User.findByPk(principalId, {
    include: [{ model: School, as: 'School', required: false }],
    ...options
  })

  if (!user || user.role !== 'principal') {
    return {
      canArchive: false,
      blockers: ['User account is not a principal or does not exist.'],
      warnings: [],
      stats: {},
      schoolInfo: {}
    }
  }

  const blockers = []
  const warnings = []

  // 1. Check if principal is active
  if (user.status === 'ACTIVE') {
    blockers.push('Principal is active. Please deactivate the principal before archiving.')
  }

  // 2. Check if principal has never logged in
  if (!user.lastLogin) {
    blockers.push('Principal has never logged in. Archiving requires manual review.')
  } else {
    // 3. Check inactivity retention period
    const retentionDays = parseInt(process.env.PRINCIPAL_DELETE_AFTER_DAYS, 10) || 90
    const inactiveMs = Date.now() - new Date(user.lastLogin).getTime()
    const inactiveDays = Math.floor(inactiveMs / (1000 * 60 * 60 * 24))
    if (inactiveDays < retentionDays) {
      blockers.push(`Principal has been inactive for ${inactiveDays} days (retention requirement is ${retentionDays} days). Cannot archive yet.`)
    }
  }

  // 4. Operational dependency checking (One Active Principal per branch)
  let schoolInfo = {}
  if (user.schoolId) {
    const school = await School.findByPk(user.schoolId, options)
    if (school) {
      schoolInfo = {
        id: school.id,
        name: school.name,
        status: school.status || 'Active'
      }

      // Check if school branch has active operations (teachers, classes, or students)
      const activeTeachersCount = await Teacher.count({ where: { schoolId: school.id, isActive: true }, ...options })
      const activeClassesCount = await Class.count({ where: { schoolId: school.id }, ...options })
      const activeStudentsCount = await Student.count({ where: { schoolId: school.id, isActive: true }, ...options })

      const hasActiveOperations = activeTeachersCount > 0 || activeClassesCount > 0 || activeStudentsCount > 0

      // Check if there is another active principal in the branch
      const otherActivePrincipal = await User.findOne({
        where: {
          schoolId: school.id,
          role: 'principal',
          status: 'ACTIVE',
          id: { [Op.ne]: principalId }
        },
        ...options
      })

      if (hasActiveOperations && !otherActivePrincipal) {
        blockers.push(`The school branch '${school.name}' has active operations (${activeStudentsCount} students, ${activeTeachersCount} teachers) but no other active principal is assigned. Please assign a new active principal first.`)
      }
    }
  }

  // Collect historical metadata count statistics
  const noticesCount = await Notice.count({ where: { createdBy: principalId }, ...options })
  const activityLogsCount = await require('../models/ActivityLog').count({ where: { actorId: principalId }, ...options })
  const teacherEvaluationsCount = await TeacherPerformanceLog.count({ where: { loggedBy: principalId }, ...options })
  const deviceTokensCount = await DeviceToken.count({ where: { userId: principalId }, ...options })

  let schoolStats = {}
  if (user.schoolId) {
    schoolStats = {
      students: await Student.count({ where: { schoolId: user.schoolId }, ...options }),
      teachers: await Teacher.count({ where: { schoolId: user.schoolId }, ...options }),
      classes: await Class.count({ where: { schoolId: user.schoolId }, ...options })
    }
  }

  if (noticesCount > 0) {
    warnings.push(`Principal has created ${noticesCount} notices. Archiving will preserve these but orphan their ownership.`)
  }
  if (teacherEvaluationsCount > 0) {
    warnings.push(`Principal has conducted ${teacherEvaluationsCount} teacher evaluations.`)
  }

  let inactiveSinceDays = null
  if (user.lastLogin) {
    const inactiveMs = Date.now() - new Date(user.lastLogin).getTime()
    inactiveSinceDays = Math.floor(inactiveMs / (1000 * 60 * 60 * 24))
  }

  return {
    canArchive: blockers.length === 0,
    blockers,
    warnings,
    principalName: user.name,
    inactiveSince: inactiveSinceDays,
    lastLogin: user.lastLogin,
    schoolInfo,
    stats: {
      notices: noticesCount,
      activityLogs: activityLogsCount,
      teacherEvaluations: teacherEvaluationsCount,
      deviceTokens: deviceTokensCount,
      ...schoolStats
    }
  }
}

module.exports = {
  canDeleteStudent,
  canDeactivateTeacher,
  canDeleteClass,
  canArchivePrincipal
}
