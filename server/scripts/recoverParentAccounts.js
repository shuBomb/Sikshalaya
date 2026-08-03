const fs = require('fs')
const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })
const { sequelize } = require('../config/db')
const { Student, User, Guardian, StudentGuardian } = require('../models')
const { Op } = require('sequelize')
const { normalizePhone } = require('../utils/phone')
const {
  findOrCreateParentUser,
  findOrCreateGuardian,
  linkStudentGuardian
} = require('../services/guardianService')

const mode = process.argv.includes('--execute') ? 'execute' : process.argv.includes('--report') ? 'report' : null

if (!mode) {
  console.log('Usage:')
  console.log('  node recoverParentAccounts.js --report    (Dry-run simulation and planning)')
  console.log('  node recoverParentAccounts.js --execute   (Execute transactional provisioning)')
  process.exit(1)
}

async function runRecovery() {
  console.log('============================================================')
  console.log(`         PARENT PROVISIONING RECOVERY MIGRATION (${mode.toUpperCase()})`)
  console.log('============================================================\n')

  try {
    // 1. Fetch active students with guardianPhone
    const activeStudents = await Student.findAll({
      where: {
        guardianPhone: { [Op.ne]: null, [Op.ne]: '' },
        isActive: true
      }
    })

    const toProcess = []
    for (const s of activeStudents) {
      const normalized = normalizePhone(s.guardianPhone)
      // Check if parent User already exists
      const userExists = await User.findOne({
        where: { phone: normalized, role: 'parent' }
      })
      if (!userExists) {
        toProcess.push(s)
      }
    }

    if (toProcess.length === 0) {
      console.log('Zero active students require provisioning. Migration completed (all caught up).')
      process.exit(0)
    }

    console.log(`Found ${toProcess.length} active students requiring parent provisioning.\n`)

    if (mode === 'report') {
      const uniquePhones = new Set()
      let usersToCreate = 0
      let guardiansToCreate = 0
      let linksToCreate = 0
      let skippedCount = 0

      // Map to track simulated parent/guardian creations
      const simulatedUsers = new Set()
      const simulatedGuardians = new Set()

      for (const s of toProcess) {
        const normalized = normalizePhone(s.guardianPhone)
        uniquePhones.add(normalized)

        // Check if User already exists (should not, but let's check)
        const userExists = await User.findOne({ where: { phone: normalized, role: 'parent' } })
        const guardianExists = await Guardian.findOne({ where: { phone: normalized } })
        const linkExists = (userExists && guardianExists) ? await StudentGuardian.findOne({
          where: { studentId: s.id, guardianId: guardianExists.id }
        }) : null

        if (userExists && guardianExists && linkExists) {
          skippedCount++
          continue
        }

        linksToCreate++

        if (!userExists && !simulatedUsers.has(normalized)) {
          simulatedUsers.add(normalized)
          usersToCreate++
        }

        if (!guardianExists && !simulatedGuardians.has(normalized)) {
          simulatedGuardians.add(normalized)
          guardiansToCreate++
        }
      }

      console.log('------------------------------------------------------------')
      console.log('                DRY-RUN SIMULATION REPORT                   ')
      console.log('------------------------------------------------------------')
      console.log(`Students Processed:               ${toProcess.length}`)
      console.log(`Users To Create (Parent Role):     ${usersToCreate}`)
      console.log(`Guardians To Create:               ${guardiansToCreate}`)
      console.log(`Links To Create:                   ${linksToCreate}`)
      console.log(`Skipped Records (Already Linked):  ${skippedCount}`)
      console.log(`Estimated Execution Count:         ${toProcess.length - skippedCount}`)
      console.log('------------------------------------------------------------')
      console.log('\nOUTCOME: REPORT GENERATED. RUN WITH --execute TO APPLY.')
      process.exit(0)
    }

    // -------------------------------------------------------------------------
    // EXECUTION MODE
    // -------------------------------------------------------------------------
    let successCount = 0
    let failedCount = 0
    let skippedCount = 0

    const csvRows = [['Row', 'Student ID', 'Student Name', 'Admission No', 'Phone', 'Status', 'Details']]
    const logPath = path.join(__dirname, '../parent_recovery_execution_log.csv')

    for (let i = 0; i < toProcess.length; i++) {
      const s = toProcess[i]
      const row = i + 1
      const normalized = normalizePhone(s.guardianPhone)

      // Double check existences for idempotency
      const userExists = await User.findOne({ where: { phone: normalized, role: 'parent' } })
      const guardianExists = await Guardian.findOne({ where: { phone: normalized } })
      const linkExists = (userExists && guardianExists) ? await StudentGuardian.findOne({
        where: { studentId: s.id, guardianId: guardianExists.id }
      }) : null

      if (userExists && guardianExists && linkExists) {
        skippedCount++
        csvRows.push([row, s.id, s.name, s.admissionNo, normalized, 'SKIPPED', 'Already fully provisioned'])
        continue
      }

      const transaction = await sequelize.transaction()
      try {
        // 1. Find or create Parent User
        const parentUser = await findOrCreateParentUser({
          name: s.guardianName,
          phone: s.guardianPhone,
          email: s.guardianEmail,
          transaction
        })

        // 2. Find or create Guardian Profile
        const guardian = await findOrCreateGuardian({
          userId: parentUser.id,
          name: s.guardianName,
          phone: s.guardianPhone,
          email: s.guardianEmail,
          transaction
        })

        // 3. Link Student & Guardian
        await linkStudentGuardian({
          studentId: s.id,
          guardianId: guardian.id,
          relation: s.guardianRelation,
          transaction
        })

        await transaction.commit()
        successCount++
        csvRows.push([row, s.id, s.name, s.admissionNo, normalized, 'SUCCESS', `Linked to Parent User ${parentUser.id}, Guardian ${guardian.id}`])
      } catch (err) {
        await transaction.rollback()
        failedCount++
        console.error(`Row ${row} failed (Student ID ${s.id}):`, err.message)
        csvRows.push([row, s.id, s.name, s.admissionNo, normalized, 'FAILED', err.message])
      }
    }

    // Write CSV execution report
    const csvContent = csvRows.map(r => r.join(',')).join('\n')
    fs.writeFileSync(logPath, csvContent, 'utf8')

    console.log('------------------------------------------------------------')
    console.log('                  EXECUTION COMPLETED                       ')
    console.log('------------------------------------------------------------')
    console.log(`Success:                           ${successCount}`)
    console.log(`Failed:                            ${failedCount}`)
    console.log(`Skipped:                           ${skippedCount}`)
    console.log(`Detailed log written to:           ${logPath}`)
    console.log('------------------------------------------------------------')

    process.exit(failedCount > 0 ? 1 : 0)
  } catch (err) {
    console.error('Migration execution failed:', err)
    process.exit(1)
  }
}

runRecovery()
