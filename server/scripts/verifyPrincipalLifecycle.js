require('dotenv').config()
const { connectDB } = require('../config/db')
const { User, School, DeviceToken, ActivityLog, Teacher, Class, Student } = require('../models')
const { Op } = require('sequelize')
const { canArchivePrincipal } = require('../services/deleteValidationService')

async function runTests() {
  console.log('🚀 Starting Principal Lifecycle Verification Suite...\n')

  // Connect to the DB
  await connectDB()

  // Clean up any stray records from previous aborted/failed runs
  console.log('🧹 Cleaning up stray test records from previous runs...')
  try {
    const oldSchools = await School.findAll({ where: { email: 'lifecycle@test.com' } })
    for (const oldSch of oldSchools) {
      await School.update({ principalId: null }, { where: { id: oldSch.id } })
      await Class.destroy({ where: { schoolId: oldSch.id } })
      await School.destroy({ where: { id: oldSch.id } })
    }
    await Teacher.destroy({ where: { email: 'teacher@test.com' } })
    await User.destroy({ where: { email: ['alpha@test.com', 'beta@test.com', 'admin.actor@test.com', 'reg@test.com', 'dummy@test.com'] } })
  } catch (cleanErr) {
    console.warn('⚠️ Idempotent cleanup warning:', cleanErr.message)
  }

  // 0. Setup Test Data
  console.log('📦 Setting up test school and accounts...')
  const school = await School.create({
    name: 'Lifecycle Test School',
    address: '123 Test St',
    city: 'Test City',
    state: 'Test State',
    phone: '1234567890',
    email: 'lifecycle@test.com',
    status: 'Active'
  })

  // Create an actor admin user
  const adminActor = await User.create({
    name: 'Admin Actor',
    email: 'admin.actor@test.com',
    role: 'superadmin',
    password: 'password123',
    status: 'ACTIVE'
  })

  // Create principal A and B
  const principalA = await User.create({
    name: 'Principal Alpha',
    email: 'alpha@test.com',
    role: 'principal',
    schoolId: school.id,
    password: 'password123',
    status: 'INACTIVE'
  })

  const principalB = await User.create({
    name: 'Principal Beta',
    email: 'beta@test.com',
    role: 'principal',
    schoolId: school.id,
    password: 'password123',
    status: 'INACTIVE'
  })

  console.log('✅ Test data initialized.\n')

  try {
    // ----------------------------------------------------
    // TEST 1: Strict Active Principal Validation
    // ----------------------------------------------------
    console.log('🧪 TEST 1: Enforcing One Active Principal per school...')
    
    // Activate Alpha
    await sequelizeUpdateUserStatus(principalA.id, 'ACTIVE', school.id)
    const schoolAfterAlpha = await School.findByPk(school.id)
    if (schoolAfterAlpha.principalId !== principalA.id) {
      throw new Error('Alpha should be school principal')
    }
    console.log('  - Alpha activated successfully.')

    // Attempt to activate Beta (should fail)
    try {
      await sequelizeUpdateUserStatus(principalB.id, 'ACTIVE', school.id)
      throw new Error('Should have failed to activate a second principal')
    } catch (err) {
      if (err.message.includes('already has an active principal')) {
        console.log('  - Correctly blocked activating a second active principal (Beta).')
      } else {
        throw err
      }
    }

    // ----------------------------------------------------
    // TEST 2: Deactivation & Reference Clearing
    // ----------------------------------------------------
    console.log('\n🧪 TEST 2: Deactivating principal clears school reference...')
    await sequelizeUpdateUserStatus(principalA.id, 'INACTIVE', school.id)
    const schoolAfterDeactivate = await School.findByPk(school.id)
    if (schoolAfterDeactivate.principalId !== null) {
      throw new Error('Deactivating principal should clear School.principalId')
    }
    console.log('  - Deactivation cleared School.principalId successfully.')

    // ----------------------------------------------------
    // TEST 3: Archive Preview Blockers & Warnings
    // ----------------------------------------------------
    console.log('\n🧪 TEST 3: Archive Preview validation...')
    
    // Block 1: Principal is Active
    await sequelizeUpdateUserStatus(principalA.id, 'ACTIVE', school.id)
    let preview = await canArchivePrincipal(principalA.id)
    if (preview.canArchive || !preview.blockers.some(b => b.includes('deactivate'))) {
      throw new Error('Active principal should block archival preview')
    }
    console.log('  - Active state correctly blocked preview.')

    // Deactivate for next blockers
    await sequelizeUpdateUserStatus(principalA.id, 'INACTIVE', school.id)

    // Block 2: Never logged in
    preview = await canArchivePrincipal(principalA.id)
    if (preview.canArchive || !preview.blockers.some(b => b.includes('never logged in'))) {
      throw new Error('Never logged in should block archival preview')
    }
    console.log('  - Never logged in correctly blocked preview.')

    // Block 3: Retention duration
    await principalA.update({ lastLogin: new Date() })
    preview = await canArchivePrincipal(principalA.id)
    if (preview.canArchive || !preview.blockers.some(b => b.includes('inactive for'))) {
      throw new Error('Recent login (retention not met) should block archival preview')
    }
    console.log('  - Inactivity duration check correctly blocked preview.')

    // Setup active school operations (active teachers/classes)
    await Teacher.create({
      name: 'Test Teacher',
      email: 'teacher@test.com',
      schoolId: school.id,
      employeeId: 'EMP123',
      isActive: true
    })
    await Class.create({
      name: 'Class 10',
      section: 'A',
      schoolId: school.id,
      academicYear: '2025-26'
    })

    // Simulate inactivity (95 days ago)
    await principalA.update({ lastLogin: new Date(Date.now() - 95 * 24 * 60 * 60 * 1000) })

    // Block 4: Active branch operations but no other active principal
    preview = await canArchivePrincipal(principalA.id)
    if (preview.canArchive || !preview.blockers.some(b => b.includes('no other active principal'))) {
      throw new Error('Active branch operations without an active principal should block archival')
    }
    console.log('  - Active branch operations blocker correctly triggered.')

    // Resolve blocker by activating Principal Beta
    await sequelizeUpdateUserStatus(principalB.id, 'ACTIVE', school.id)
    preview = await canArchivePrincipal(principalA.id)
    if (!preview.canArchive) {
      throw new Error(`Should be archivable now. Blockers: ${preview.blockers.join(', ')}`)
    }
    console.log('  - Preview successfully cleared when blockers were resolved.')

    // ----------------------------------------------------
    // TEST 4: Archive Execution
    // ----------------------------------------------------
    console.log('\n🧪 TEST 4: Archive Execution...')
    
    // Create device token to verify it gets destroyed
    await DeviceToken.create({
      userId: principalA.id,
      token: 'mock-device-token-123',
      platform: 'android'
    })

    await sequelizeArchivePrincipal(principalA.id, adminActor.id)
    
    const archivedUser = await User.findByPk(principalA.id)
    if (archivedUser.status !== 'ARCHIVED' || !archivedUser.archivedAt || archivedUser.archivedBy !== adminActor.id) {
      throw new Error('Archive attributes were not updated correctly')
    }

    const tokenCount = await DeviceToken.count({ where: { userId: principalA.id } })
    if (tokenCount !== 0) {
      throw new Error('Device tokens should be destroyed upon archival')
    }

    const schoolAfterArchive = await School.findByPk(school.id)
    if (schoolAfterArchive.principalId === principalA.id) {
      throw new Error('School principal reference should be cleared')
    }

    const archiveLogs = await ActivityLog.findAll({
      where: { actorId: adminActor.id, action: 'archived' }
    })
    const archiveLog = archiveLogs.find(l => {
      const res = typeof l.resource === 'string' ? JSON.parse(l.resource) : l.resource
      return res?.details === `principal ${principalA.name}`
    })
    const archiveMeta = archiveLog ? (typeof archiveLog.meta === 'string' ? JSON.parse(archiveLog.meta) : archiveLog.meta) : null
    if (!archiveLog || archiveMeta?.newStatus !== 'ARCHIVED') {
      throw new Error('Activity log metadata for archive is missing or incorrect')
    }
    console.log('  - Archival executed successfully, device tokens destroyed, school reference cleared, and activity logged.')

    // ----------------------------------------------------
    // TEST 5: Restore
    // ----------------------------------------------------
    console.log('\n🧪 TEST 5: Restoration...')
    
    await sequelizeRestorePrincipal(principalA.id, adminActor.id)
    const restoredUser = await User.findByPk(principalA.id)
    if (restoredUser.status !== 'INACTIVE' || !restoredUser.restoredAt || restoredUser.restoredBy !== adminActor.id) {
      throw new Error('Restored user should be INACTIVE and have audit metadata')
    }

    const restoreLogs = await ActivityLog.findAll({
      where: { actorId: adminActor.id, action: 'restored' }
    })
    const restoreLog = restoreLogs.find(l => {
      const res = typeof l.resource === 'string' ? JSON.parse(l.resource) : l.resource
      return res?.details === `principal ${principalA.name}`
    })
    const restoreMeta = restoreLog ? (typeof restoreLog.meta === 'string' ? JSON.parse(restoreLog.meta) : restoreLog.meta) : null
    if (!restoreLog || restoreMeta?.newStatus !== 'INACTIVE') {
      throw new Error('Activity log for restoration is incorrect')
    }
    console.log('  - Restored successfully to INACTIVE status with complete audit log.')

    // ----------------------------------------------------
    // TEST 6: Concurrent Restore and Activation
    // ----------------------------------------------------
    console.log('\n🧪 TEST 6: Concurrency & Parallel requests...')
    
    // Archive principal A and B again
    await principalA.update({ status: 'ARCHIVED' })
    await principalB.update({ status: 'ARCHIVED' })

    // Simulate parallel restore (both should succeed to INACTIVE)
    console.log('  - Attempting parallel restore of A and B...')
    await Promise.all([
      sequelizeRestorePrincipal(principalA.id, adminActor.id),
      sequelizeRestorePrincipal(principalB.id, adminActor.id)
    ])
    const statusA = (await User.findByPk(principalA.id)).status
    const statusB = (await User.findByPk(principalB.id)).status
    if (statusA !== 'INACTIVE' || statusB !== 'INACTIVE') {
      throw new Error('Parallel restore failed')
    }
    console.log('  - Both restored to INACTIVE in parallel successfully.')

    // Simulate parallel activation of both. Only one must succeed!
    console.log('  - Attempting parallel activation of A and B...')
    let successCount = 0
    let failureCount = 0
    await Promise.all([
      sequelizeUpdateUserStatus(principalA.id, 'ACTIVE', school.id)
        .then(() => { successCount++ })
        .catch(() => { failureCount++ }),
      sequelizeUpdateUserStatus(principalB.id, 'ACTIVE', school.id)
        .then(() => { successCount++ })
        .catch(() => { failureCount++ })
    ])

    if (successCount !== 1 || failureCount !== 1) {
      throw new Error(`Concurrency check failed. Successes: ${successCount}, Failures: ${failureCount}`)
    }
    console.log('  - Concurrency control verified: exactly one active principal constraint was maintained.')

    // ----------------------------------------------------
    // TEST 7: Lifecycle Regression Sequence
    // ----------------------------------------------------
    console.log('\n🧪 TEST 7: Lifecycle Regression Sequence (Double Cycle)...')
    // Active -> Inactive -> Archived -> Restore -> Inactive -> Active -> Archived
    
    const regUser = await User.create({
      name: 'Reg Principal',
      email: 'reg@test.com',
      role: 'principal',
      schoolId: school.id,
      password: 'password123',
      status: 'INACTIVE'
    })

    // Deactivate whatever principal is currently active to make school clear
    await School.update({ principalId: null }, { where: { id: school.id } })
    await User.update({ status: 'INACTIVE' }, { where: { schoolId: school.id, role: 'principal' } })

    // Cycle 1: ACTIVE -> INACTIVE -> ARCHIVED -> RESTORE -> INACTIVE
    await sequelizeUpdateUserStatus(regUser.id, 'ACTIVE', school.id)
    await sequelizeUpdateUserStatus(regUser.id, 'INACTIVE', school.id)
    await regUser.update({ lastLogin: new Date(Date.now() - 95 * 24 * 60 * 60 * 1000) }) // bypass duration blocker
    // Create an other principal as active so we bypass branch operations blocker
    const dummyActive = await User.create({ name: 'Dummy', email: 'dummy@test.com', role: 'principal', schoolId: school.id, password: 'password123', status: 'ACTIVE' })
    await School.update({ principalId: dummyActive.id }, { where: { id: school.id } })

    await sequelizeArchivePrincipal(regUser.id, adminActor.id)
    await sequelizeRestorePrincipal(regUser.id, adminActor.id)
    let state = await User.findByPk(regUser.id)
    if (state.status !== 'INACTIVE') throw new Error('Cycle 1 restoration failed')

    // Cycle 2: INACTIVE -> ACTIVE -> ARCHIVED (after deactivating dummyActive)
    await School.update({ principalId: null }, { where: { id: school.id } })
    await dummyActive.update({ status: 'INACTIVE' })
    await sequelizeUpdateUserStatus(regUser.id, 'ACTIVE', school.id)
    await sequelizeUpdateUserStatus(regUser.id, 'INACTIVE', school.id)
    await sequelizeArchivePrincipal(regUser.id, adminActor.id)
    state = await User.findByPk(regUser.id)
    if (state.status !== 'ARCHIVED') throw new Error('Cycle 2 archival failed')

    console.log('  - Lifecycle Regression double-cycle completed successfully with consistent state.')

    console.log('\n🎉 ALL LIFECYCLE VERIFICATION TESTS PASSED SUCCESSFULLY! 🎉')

  } finally {
    // Clean up test data so we don't dirty the dev DB
    console.log('\n🧹 Cleaning up test database records...')
    try {
      if (school) {
        await School.update({ principalId: null }, { where: { id: school.id } })
        await Teacher.destroy({ where: { email: 'teacher@test.com' } })
        await Class.destroy({ where: { schoolId: school.id } })
        await School.destroy({ where: { id: school.id } })
      }
      await User.destroy({ where: { email: ['alpha@test.com', 'beta@test.com', 'admin.actor@test.com', 'reg@test.com', 'dummy@test.com'] } })
    } catch (cleanErr) {
      console.warn('⚠️ Cleanup error:', cleanErr.message)
    }
    console.log('✅ Clean up complete.')
  }
}

// Mimic route transactional updates for user status
async function sequelizeUpdateUserStatus(userId, status, schoolId) {
  const { sequelize } = require('../config/db')
  const t = await sequelize.transaction()
  try {
    const user = await User.findByPk(userId, { transaction: t, lock: t.LOCK.UPDATE })
    
    if (status === 'ACTIVE') {
      const existing = await User.findOne({
        where: { schoolId, role: 'principal', status: 'ACTIVE', id: { [Op.ne]: userId } },
        transaction: t,
        lock: t.LOCK.UPDATE
      })
      if (existing) {
        throw new Error('This school branch already has an active principal.')
      }
      await user.update({ status }, { transaction: t })
      await School.update({ principalId: userId }, { where: { id: schoolId }, transaction: t })
    } else {
      await user.update({ status }, { transaction: t })
      await School.update({ principalId: null }, { where: { principalId: userId }, transaction: t })
    }
    await t.commit()
  } catch (err) {
    await t.rollback()
    throw err
  }
}

// Mimic route transactional updates for archiving
async function sequelizeArchivePrincipal(userId, actorId) {
  const { sequelize } = require('../config/db')
  const t = await sequelize.transaction()
  try {
    const user = await User.findByPk(userId, { transaction: t, lock: t.LOCK.UPDATE })
    await user.update({
      status: 'ARCHIVED',
      archivedAt: new Date(),
      archivedBy: actorId
    }, { transaction: t })
    await School.update({ principalId: null }, { where: { principalId: userId }, transaction: t })
    await DeviceToken.destroy({ where: { userId }, transaction: t })
    await t.commit()

    const { logActivity } = require('../services/activityService')
    await logActivity(
      { user: { id: actorId, role: 'superadmin', name: 'Admin Actor' } },
      'archived',
      `principal ${user.name}`,
      {
        schoolId: user.schoolId,
        principalId: user.id,
        newStatus: 'ARCHIVED'
      }
    )
  } catch (err) {
    await t.rollback()
    throw err
  }
}

// Mimic route transactional updates for restoring
async function sequelizeRestorePrincipal(userId, actorId) {
  const { sequelize } = require('../config/db')
  const t = await sequelize.transaction()
  try {
    const user = await User.findByPk(userId, { transaction: t, lock: t.LOCK.UPDATE })
    await user.update({
      status: 'INACTIVE',
      restoredAt: new Date(),
      restoredBy: actorId
    }, { transaction: t })
    await t.commit()

    const { logActivity } = require('../services/activityService')
    await logActivity(
      { user: { id: actorId, role: 'superadmin', name: 'Admin Actor' } },
      'restored',
      `principal ${user.name}`,
      {
        schoolId: user.schoolId,
        principalId: user.id,
        newStatus: 'INACTIVE'
      }
    )
  } catch (err) {
    await t.rollback()
    throw err
  }
}

runTests().catch(err => {
  console.error('\n❌ Verification Suite Failed:', err)
  process.exit(1)
})
