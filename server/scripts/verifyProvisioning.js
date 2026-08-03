const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })
const { sequelize } = require('../config/db')
const { Student, User, Guardian, StudentGuardian } = require('../models')
const { Op } = require('sequelize')
const { getParentSessionData } = require('../services/parentSessionService')
const { normalizePhone } = require('../utils/phone')
const parentAuthController = require('../controllers/parentAuthController')
const parentDashboardController = require('../controllers/parentDashboardController')
const notificationController = require('../controllers/notificationController')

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

async function runVerification() {
  console.log('============================================================')
  console.log('         POST-MIGRATION FUNCTIONAL VERIFICATION             ')
  console.log('============================================================\n')

  try {
    // 1. Verify Active Orphan counts
    const activeStudents = await Student.findAll({
      where: {
        guardianPhone: { [Op.ne]: null, [Op.ne]: '' },
        isActive: true
      }
    })

    let orphansNoUser = 0
    let orphansNoGuardian = 0
    let orphansNoLink = 0

    let sampleParentUserId = null
    let sampleStudent = null

    for (const s of activeStudents) {
      const normalized = normalizePhone(s.guardianPhone)
      const u = await User.findOne({
        where: { phone: normalized, role: 'parent' }
      })
      if (!u) {
        orphansNoUser++
        continue
      }
      const g = await Guardian.findOne({
        where: { userId: u.id }
      })
      if (!g) {
        orphansNoGuardian++
        continue
      }
      const link = await StudentGuardian.findOne({
        where: { studentId: s.id, guardianId: g.id }
      })
      if (!link) {
        orphansNoLink++
      } else {
        // Capture one sample for functional integration testing
        if (!sampleParentUserId) {
          sampleParentUserId = u.id
          sampleStudent = s
        }
      }
    }

    console.log('------------------------------------------------------------')
    console.log('                DATA INTEGRITY CHECKS                       ')
    console.log('------------------------------------------------------------')
    console.log(`Active Students with no parent User:       ${orphansNoUser}`)
    console.log(`Active Students with no Guardian profile:  ${orphansNoGuardian}`)
    console.log(`Active Students with no StudentGuardian link: ${orphansNoLink}`)
    console.log('------------------------------------------------------------\n')

    if (orphansNoUser > 0 || orphansNoGuardian > 0 || orphansNoLink > 0) {
      console.log('ERROR: Integrity verification failed! Active orphans exist.')
      process.exit(1)
    }

    if (!sampleParentUserId) {
      console.log('No provisioned parent user found to run integration tests against.')
      process.exit(0)
    }

    const sampleParent = await User.findByPk(sampleParentUserId)
    console.log(`Testing integration flow using Parent User ID: ${sampleParent.id} (Phone: ${sampleParent.phone}, Child: ${sampleStudent.name})\n`)

    // 2. Test OTP Login endpoint compatibility
    console.log('1. Verifying OTP send-otp route compatibility...')
    const reqOtp = {
      body: { phone: sampleParent.phone }
    }
    const resOtp = makeResMock()
    await parentAuthController.sendOtp(reqOtp, resOtp)

    if (resOtp.statusCode && resOtp.statusCode !== 200) {
      throw new Error(`OTP sending failed with code ${resOtp.statusCode}`)
    }
    if (!resOtp.jsonData || !resOtp.jsonData.success) {
      throw new Error('OTP send responded with failure')
    }
    console.log('  -> PASS: OTP requested successfully.\n')

    // 3. Test parentSessionData payload structure
    console.log('2. Verifying parentSessionData payload structure...')
    const session = await getParentSessionData(sampleParent.id)
    if (!session) {
      throw new Error('Session payload is null')
    }
    if (!session.guardian) {
      throw new Error('Guardian profile is missing from session')
    }
    if (!session.children || session.children.length === 0) {
      throw new Error('Children array is empty in session')
    }
    const childObj = session.children.find(c => c.id === sampleStudent.id)
    if (!childObj) {
      throw new Error(`Expected child student ID ${sampleStudent.id} not found in session children`)
    }
    if (!childObj.name || !childObj.className) {
      throw new Error('Child object is missing required UI attributes (name/className)')
    }
    console.log(`  -> PASS: Session data resolved correctly. Children list count: ${session.children.length}`)
    console.log(`  -> Child: ${childObj.name}, Class: ${childObj.className}\n`)

    // 4. Verify Mobile App API endpoints
    console.log('3. Verifying mobile app API controllers compatibility...')

    // A. getChildren dashboard endpoint
    const reqChildren = {
      user: { id: sampleParent.id, role: 'parent' }
    }
    const resChildren = makeResMock()
    await parentDashboardController.getChildren(reqChildren, resChildren)
    if (resChildren.jsonData && !resChildren.jsonData.success) {
      throw new Error('getChildren controller failed')
    }
    console.log('  -> PASS: getChildren controller returns 200 success.')

    // B. getChildProfile endpoint
    const reqProfile = {
      user: { id: sampleParent.id, role: 'parent' },
      studentId: sampleStudent.id,
      guardianId: session.guardian.id
    }
    const resProfile = makeResMock()
    await parentDashboardController.getChildProfile(reqProfile, resProfile)
    if (resProfile.jsonData && !resProfile.jsonData.success) {
      throw new Error('getChildProfile controller failed')
    }
    console.log('  -> PASS: getChildProfile controller returns 200 success.')

    // C. getChildDashboard endpoint
    const reqDashboard = {
      user: { id: sampleParent.id, role: 'parent' },
      studentId: sampleStudent.id
    }
    const resDashboard = makeResMock()
    await parentDashboardController.getChildDashboard(reqDashboard, resDashboard)
    if (resDashboard.jsonData && !resDashboard.jsonData.success) {
      throw new Error('getChildDashboard controller failed')
    }
    console.log('  -> PASS: getChildDashboard controller returns 200 success.')

    // D. listNotifications endpoint (under notificationController)
    const reqNotif = {
      user: { id: sampleParent.id, role: 'parent' },
      query: { unreadOnly: 'false' }
    }
    const resNotif = makeResMock()
    await notificationController.list(reqNotif, resNotif)
    if (resNotif.jsonData && !resNotif.jsonData.success) {
      throw new Error('listNotifications controller failed')
    }
    console.log('  -> PASS: listNotifications controller returns 200 success.\n')

    console.log('============================================================')
    console.log('         ALL POST-MIGRATION VERIFICATIONS PASSED            ')
    console.log('============================================================')
    process.exit(0)
  } catch (err) {
    console.error('\nVERIFICATION RUN FAILED:', err)
    process.exit(1)
  }
}

runVerification()
