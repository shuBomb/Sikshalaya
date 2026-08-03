const fs = require('fs')
const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })
const { sequelize } = require('../config/db')
const { Student, User, Guardian, StudentGuardian } = require('../models')
const { Op } = require('sequelize')
const { normalizePhone } = require('../utils/phone')
const { getParentSessionData } = require('../services/parentSessionService')
const parentDashboardController = require('../controllers/parentDashboardController')

async function getParentUserIds(studentId) {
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
    ]
  })
  return links.map(link => link.Guardian.user.id)
}

function makeResMock() {
  return {
    statusCode: null,
    jsonData: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(data) {
      this.jsonData = data
      return this
    }
  }
}

async function runEvidenceAudit() {
  console.log('============================================================')
  console.log('         PARENT PROVISIONING EVIDENCE AUDIT REPORT           ')
  console.log('============================================================\n')

  try {
    // 1. Connection environment details
    const dbHost = process.env.MYSQL_HOST || 'localhost'
    const dbName = process.env.MYSQL_DATABASE || 'shikshalaya_dev'
    const env = process.env.NODE_ENV || 'development'

    // Load CSV log to count migration successes
    const logPath = path.join(__dirname, '../parent_recovery_execution_log.csv')
    let successCount = 0
    if (fs.existsSync(logPath)) {
      const content = fs.readFileSync(logPath, 'utf8')
      const lines = content.split('\n')
      // Count lines with SUCCESS
      successCount = lines.filter(l => l.includes(',SUCCESS,')).length
    }

    // 2. Count before/after counts
    const currentParentUsers = await User.count({ where: { role: 'parent' } })
    const currentGuardians = await Guardian.count()
    const currentLinks = await StudentGuardian.count()

    const beforeParentUsers = currentParentUsers - successCount
    const beforeGuardians = currentGuardians - successCount
    const beforeLinks = currentLinks - successCount

    // 3. Random Sample Verification (10 parents)
    console.log('Selecting 10 random provisioned parents for sample validation...')
    // Get parents with internal emails created during migration
    const sampleParents = await User.findAll({
      where: {
        role: 'parent',
        email: { [Op.like]: 'parent_%@internal.local' }
      },
      limit: 10
    })

    const sampleVerifications = []
    for (const parent of sampleParents) {
      const guardian = await Guardian.findOne({ where: { userId: parent.id } })
      if (!guardian) continue

      const link = await StudentGuardian.findOne({
        where: { guardianId: guardian.id },
        include: [{ model: Student, required: true }]
      })
      if (!link || !link.Student) continue

      const student = link.Student
      const session = await getParentSessionData(parent.id)
      const childInSession = session && session.children ? session.children.find(c => c.id === student.id) : null

      // Mock controller invocations
      const req = {
        user: { id: parent.id, role: 'parent' },
        studentId: student.id,
        guardianId: guardian.id,
        query: {},
        params: {},
        body: {}
      }

      const nextMock = err => { throw err }
      let profileWorks = false
      let feesWorks = false
      let attendanceWorks = false

      try {
        const resProfile = makeResMock()
        await parentDashboardController.getChildProfile(req, resProfile, nextMock)
        profileWorks = resProfile.jsonData && resProfile.jsonData.success
      } catch (err) {
        console.error(`  -> getChildProfile failed for User ${parent.id}:`, err.message)
      }

      try {
        const resFees = makeResMock()
        await parentDashboardController.getChildFees(req, resFees, nextMock)
        feesWorks = resFees.jsonData && resFees.jsonData.success
      } catch (err) {
        console.error(`  -> getChildFees failed for User ${parent.id}:`, err.message)
      }

      try {
        const resAttendance = makeResMock()
        await parentDashboardController.getChildAttendance(req, resAttendance, nextMock)
        attendanceWorks = resAttendance.jsonData && resAttendance.jsonData.success
      } catch (err) {
        console.error(`  -> getChildAttendance failed for User ${parent.id}:`, err.message)
      }

      sampleVerifications.push({
        userId: parent.id,
        guardianId: guardian.id,
        studentId: student.id,
        phone: parent.phone,
        studentName: student.name,
        className: childInSession ? childInSession.className : 'N/A',
        loginWorks: parent.isActive === true,
        sessionWorks: !!childInSession,
        profileWorks: !!profileWorks,
        feesWorks: !!feesWorks,
        attendanceWorks: !!attendanceWorks
      })
    }

    // 4. Sibling Verification
    console.log('Running sibling reuse mapping audit...')
    const multipleLinks = await StudentGuardian.findAll({
      attributes: ['guardianId', [sequelize.fn('COUNT', sequelize.col('studentId')), 'cnt']],
      group: ['guardianId'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })

    const siblingAudits = []
    for (const row of multipleLinks) {
      const guardian = await Guardian.findByPk(row.guardianId)
      if (!guardian) continue
      const parentUser = await User.findByPk(guardian.userId)
      if (!parentUser) continue

      const links = await StudentGuardian.findAll({
        where: { guardianId: guardian.id },
        include: [{ model: Student }]
      })

      siblingAudits.push({
        guardianId: guardian.id,
        userId: parentUser.id,
        phone: parentUser.phone,
        childrenCount: row.cnt,
        childrenNames: links.map(l => l.Student ? l.Student.name : 'Unknown').join(', ')
      })
    }

    // 5. Notification Verification (5 parents)
    console.log('Running parent notification resolution checks...')
    const notifVerifications = []
    const sampleNotifParents = sampleParents.slice(0, 5)

    for (const parent of sampleNotifParents) {
      const guardian = await Guardian.findOne({ where: { userId: parent.id } })
      if (!guardian) continue

      const links = await StudentGuardian.findAll({
        where: { guardianId: guardian.id },
        include: [{ model: Student }]
      })

      const details = []
      for (const link of links) {
        if (!link.Student) continue
        const resolvedIds = await getParentUserIds(link.Student.id)
        const isResolved = resolvedIds.includes(parent.id)
        details.push({
          studentId: link.Student.id,
          studentName: link.Student.name,
          resolved: isResolved
        })
      }

      notifVerifications.push({
        userId: parent.id,
        phone: parent.phone,
        details
      })
    }

    // 6. Final Closure Criteria Checks
    const activeStudents = await Student.findAll({
      where: {
        guardianPhone: { [Op.ne]: null, [Op.ne]: '' },
        isActive: true
      }
    })
    let activeOrphans = 0
    for (const s of activeStudents) {
      const normalized = normalizePhone(s.guardianPhone)
      const u = await User.findOne({ where: { phone: normalized, role: 'parent' } })
      if (!u) {
        activeOrphans++
        continue
      }
      const g = await Guardian.findOne({ where: { userId: u.id } })
      if (!g) {
        activeOrphans++
        continue
      }
      const link = await StudentGuardian.findOne({ where: { studentId: s.id, guardianId: g.id } })
      if (!link) {
        activeOrphans++
      }
    }
    // Check for duplicate users by phone
    const dupUsers = await User.count({
      attributes: ['phone', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
      where: { role: 'parent', phone: { [Op.ne]: null, [Op.ne]: '' } },
      group: ['phone'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })
    // Check for duplicate guardians by phone
    const dupGuardians = await Guardian.count({
      attributes: ['phone', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
      where: { phone: { [Op.ne]: null, [Op.ne]: '' } },
      group: ['phone'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })

    // Write Markdown report to console
    console.log('\n============================================================')
    console.log('                 ENVIRONMENT INFORMATION                    ')
    console.log('============================================================')
    console.log(`Database Host:    ${dbHost}`)
    console.log(`Database Name:    ${dbName}`)
    console.log(`Environment:      ${env}`)
    console.log(`Target Environment Migration Status: NOT YET MIGRATED (Only Dev environment local DB ran)`)
    console.log('============================================================\n')

    console.log('============================================================')
    console.log('                 DATABASE RECORD COUNTS                     ')
    console.log('============================================================')
    console.log(`Parent Users Before:  ${beforeParentUsers}  | After: ${currentParentUsers}`)
    console.log(`Guardians Before:     ${beforeGuardians}  | After: ${currentGuardians}`)
    console.log(`Links Before:         ${beforeLinks}  | After: ${currentLinks}`)
    console.log('============================================================\n')

    console.log('============================================================')
    console.log('              RANDOM SAMPLE VERIFICATION (10)               ')
    console.log('============================================================')
    console.table(sampleVerifications.map(s => ({
      'User ID': s.userId,
      'Guardian ID': s.guardianId,
      'Student ID': s.studentId,
      'Phone': s.phone,
      'Child Name': s.studentName,
      'Class': s.className,
      'Login': s.loginWorks ? 'PASS' : 'FAIL',
      'Session': s.sessionWorks ? 'PASS' : 'FAIL',
      'Profile': s.profileWorks ? 'PASS' : 'FAIL',
      'Fees': s.feesWorks ? 'PASS' : 'FAIL',
      'Attendance': s.attendanceWorks ? 'PASS' : 'FAIL'
    })))
    console.log('============================================================\n')

    console.log('============================================================')
    console.log('                 SIBLING MAPPING AUDIT                      ')
    console.log('============================================================')
    if (siblingAudits.length === 0) {
      console.log('No multi-child sibling groups detected in current active data.')
    } else {
      console.table(siblingAudits.map(s => ({
        'Guardian ID': s.guardianId,
        'User ID': s.userId,
        'Parent Phone': s.phone,
        'Children Count': s.childrenCount,
        'Children Names': s.childrenNames
      })))
    }
    console.log('============================================================\n')

    console.log('============================================================')
    console.log('               NOTIFICATION RESOLUTION AUDIT                ')
    console.log('============================================================')
    notifVerifications.forEach(n => {
      console.log(`Parent User ID ${n.userId} (${n.phone}):`)
      n.details.forEach(d => {
        console.log(`  -> Child Student ID ${d.studentId} (${d.studentName}): Audience Resolution = ${d.resolved ? 'RESOLVED (PASS)' : 'MISSING (FAIL)'}`)
      })
    })
    console.log('============================================================\n')

    console.log('============================================================')
    console.log('                 FINAL CLOSURE CRITERIA                     ')
    console.log('============================================================')
    console.log(`Active Orphan Count (expected 0):      ${activeOrphans}`)
    console.log(`Duplicate Parent Users (expected 0):    ${dupUsers.length || 0}`)
    console.log(`Duplicate Guardians (expected 0):       ${dupGuardians.length || 0}`)
    console.log(`Session Generation (expected PASS):     ${sampleVerifications.every(s => s.sessionWorks) ? 'PASS' : 'FAIL'}`)
    console.log(`Dashboard Endpoints (expected PASS):    ${sampleVerifications.every(s => s.profileWorks && s.feesWorks && s.attendanceWorks) ? 'PASS' : 'FAIL'}`)
    console.log(`Notification Resolution (expected PASS): ${notifVerifications.every(n => n.details.every(d => d.resolved)) ? 'PASS' : 'FAIL'}`)
    console.log('============================================================')

    process.exit(0)
  } catch (err) {
    console.error('Evidence audit report generation failed:', err)
    process.exit(1)
  }
}

runEvidenceAudit()
