const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })
const { sequelize } = require('../config/db')
const { Student, User, Guardian } = require('../models')
const { Op } = require('sequelize')
const { normalizePhone } = require('../utils/phone')

async function runReadinessAudit() {
  console.log('============================================================')
  console.log('         PARENT PROVISIONING READINESS AUDIT               ')
  console.log('============================================================\n')

  try {
    // 1. Fetch all students with a guardian phone
    const studentsWithPhone = await Student.findAll({
      where: {
        guardianPhone: { [Op.ne]: null, [Op.ne]: '' }
      }
    })

    const activeUnprovisioned = []
    const inactiveUnprovisioned = []

    for (const s of studentsWithPhone) {
      const normalized = normalizePhone(s.guardianPhone)
      // Check if parent user already exists
      const parentUserExists = await User.findOne({
        where: { phone: normalized, role: 'parent' }
      })

      if (!parentUserExists) {
        if (s.isActive) {
          activeUnprovisioned.push(s)
        } else {
          inactiveUnprovisioned.push(s)
        }
      }
    }

    console.log(`Active Students requiring parent provisioning:   ${activeUnprovisioned.length}`)
    console.log(`Inactive Students requiring parent provisioning: ${inactiveUnprovisioned.length}\n`)

    let roleCollisions = 0
    let malformedPhones = 0
    const uniquePhones = new Set()
    const collisionList = []

    for (const s of activeUnprovisioned) {
      const phone = String(s.guardianPhone).trim()
      const normalized = normalizePhone(phone)
      uniquePhones.add(normalized)

      // Check phone syntax
      const phoneRegex = /^\+[1-9]\d{9,14}$/
      if (!phoneRegex.test(normalized)) {
        malformedPhones++
      }

      // Check role collision (existing user with same phone and role != 'parent')
      const collision = await User.findOne({
        where: {
          phone: normalized,
          role: { [Op.ne]: 'parent' }
        }
      })

      if (collision) {
        roleCollisions++
        collisionList.push({
          studentName: s.name,
          admissionNo: s.admissionNo,
          phone: normalized,
          existingUserRole: collision.role
        })
      }
    }

    console.log('------------------------------------------------------------')
    console.log('                 READINESS AUDIT METRICS                    ')
    console.log('------------------------------------------------------------')
    console.log(`Unique Active Guardian Phones:    ${uniquePhones.size}`)
    console.log(`Role Collisions Detected:         ${roleCollisions}`)
    console.log(`Malformed Phone Numbers:          ${malformedPhones}`)
    console.log('------------------------------------------------------------')

    if (roleCollisions > 0) {
      console.log('WARNING: Role collisions detected!')
      console.table(collisionList)
    }

    if (roleCollisions === 0 && malformedPhones === 0) {
      console.log('\nOUTCOME: READINESS AUDIT PASSED - SAFE TO PROCEED (0 collisions, 0 malformed)')
      process.exit(0)
    } else {
      console.log('\nOUTCOME: READINESS AUDIT FAILED - BLOCKED BY VALIDATION ISSUES')
      process.exit(1)
    }
  } catch (err) {
    console.error('Readiness audit execution failed:', err)
    process.exit(1)
  }
}

runReadinessAudit()
