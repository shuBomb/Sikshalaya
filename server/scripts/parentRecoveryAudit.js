const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })
const { sequelize } = require('../config/db')
const { Student, User, Guardian, Class } = require('../models')
const { Op } = require('sequelize')
const { normalizePhone } = require('../utils/phone')

async function runRecoveryAudit() {
  console.log('============================================================')
  console.log('         PARENT PROVISIONING RECOVERY AUDIT TOOL            ')
  console.log('============================================================\n')

  try {
    // 1. Fetch all active students with guardianPhone
    const studentsWithPhone = await Student.findAll({
      where: {
        guardianPhone: { [Op.ne]: null, [Op.ne]: '' },
        isActive: true
      }
    })

    // Filter to those who lack a parent User (the 1200 unprovisioned students)
    const unprovisionedStudents = []
    for (const s of studentsWithPhone) {
      const u = await User.findOne({
        where: { phone: s.guardianPhone, role: 'parent' }
      })
      if (!u) {
        unprovisionedStudents.push(s)
      }
    }

    console.log(`Auditing ${unprovisionedStudents.length} unprovisioned student records...\n`)

    const uniquePhones = new Set()
    const uniqueEmails = new Set()
    let neitherPhoneNorEmail = 0
    let invalidPhoneFormatCount = 0
    let invalidEmailFormatCount = 0
    let willFailCount = 0

    // Grouping for sibling calculations
    const phoneToStudentCount = new Map()

    for (const s of unprovisionedStudents) {
      const phone = s.guardianPhone ? String(s.guardianPhone).trim() : ''
      const email = s.guardianEmail ? String(s.guardianEmail).trim() : ''

      if (!phone && !email) {
        neitherPhoneNorEmail++
      }

      let phoneValid = false
      let emailValid = true // default true if empty, else checked
      let emailConflict = false

      if (phone) {
        const normalized = normalizePhone(phone)
        uniquePhones.add(normalized)
        
        // Track for sibling count
        phoneToStudentCount.set(normalized, (phoneToStudentCount.get(normalized) || 0) + 1)

        // Validate format
        const phoneRegex = /^\+[1-9]\d{9,14}$/
        if (!phoneRegex.test(normalized)) {
          invalidPhoneFormatCount++
        } else {
          phoneValid = true
        }
      }

      if (email) {
        const normalizedEmail = email.toLowerCase()
        uniqueEmails.add(normalizedEmail)

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        if (!emailRegex.test(normalizedEmail)) {
          invalidEmailFormatCount++
          emailValid = false
        } else {
          // Check for duplicate email conflicts with existing parent Users of different phones
          if (phone) {
            const normalizedPhone = normalizePhone(phone)
            const conflict = await User.findOne({ where: { email: normalizedEmail } })
            if (conflict && conflict.phone !== normalizedPhone) {
              emailConflict = true
            }
          }
        }
      }

      // Check if student would fail provisioning immediately
      // Required: name, admissionNo, classId, guardianPhone, guardianName, valid phone, valid email, no email conflict
      const hasName = s.name && String(s.name).trim().length > 0
      const hasAdmission = s.admissionNo && String(s.admissionNo).trim().length > 0
      const hasClass = s.classId !== null
      const hasGuardianName = s.guardianName && String(s.guardianName).trim().length > 0

      if (!hasName || !hasAdmission || !hasClass || !phone || !hasGuardianName || !phoneValid || !emailValid || emailConflict) {
        willFailCount++
      }
    }

    // Calculate sibling groups
    let siblingGroupsCount = 0
    let totalStudentsInSiblingGroups = 0
    for (const [phone, count] of phoneToStudentCount.entries()) {
      if (count > 1) {
        siblingGroupsCount++
        totalStudentsInSiblingGroups += count
      }
    }

    console.log('------------------------------------------------------------')
    console.log('                   AUDIT FINDINGS                           ')
    console.log('------------------------------------------------------------')
    console.log(`1. Unique Guardian Phones:             ${uniquePhones.size}`)
    console.log(`2. Unique Guardian Emails:             ${uniqueEmails.size}`)
    console.log(`3. Students with neither phone/email:  ${neitherPhoneNorEmail}`)
    console.log(`4. Parent accounts to be created:      ${uniquePhones.size}`)
    console.log(`5. Sibling Groups:                     ${siblingGroupsCount} (${totalStudentsInSiblingGroups} students total)`)
    console.log(`6. Invalid Phone Formats:              ${invalidPhoneFormatCount}`)
    console.log(`7. Invalid Email Formats:              ${invalidEmailFormatCount}`)
    console.log(`8. Records failing provisioning:       ${willFailCount}`)
    console.log('------------------------------------------------------------')
    console.log('              ESTIMATED PROVISIONING PLAN                   ')
    console.log('------------------------------------------------------------')
    console.log(`Students:           ${unprovisionedStudents.length}`)
    console.log(`Unique Parents:     ${uniquePhones.size}`)
    console.log(`Unique Guardians:   ${uniquePhones.size}`)
    console.log(`Sibling Groups:     ${siblingGroupsCount}`)
    console.log(`Invalid Records:    ${willFailCount}`)
    console.log('============================================================')

    process.exit(0)
  } catch (err) {
    console.error('Recovery audit run failed:', err)
    process.exit(1)
  }
}

runRecoveryAudit()
