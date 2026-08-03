const fs = require('fs')
const path = require('path')
require('dotenv').config()
const { sequelize } = require('../config/db')
const { User, Guardian, Student, StudentGuardian } = require('../models')
const { Op } = require('sequelize')
const { normalizePhone } = require('../utils/phone')

// CSV rows buffer
const csvRows = [['Check #', 'Check Name', 'Affected Table', 'Record ID', 'Details']]

function addRecord(checkNum, checkName, table, id, details) {
  csvRows.push([
    checkNum,
    checkName,
    table,
    id,
    String(details).replace(/,/g, ';').replace(/\n/g, ' ')
  ])
}

async function runAudit() {
  console.log('============================================================')
  console.log('         SIKSHALAYA PRODUCTION DATA INTEGRITY AUDIT          ')
  console.log('============================================================')
  console.log('Starting 16 database integrity checks...\n')

  try {
    // Check 1: Students with guardianPhone but no parent User
    const studentsWithPhone = await Student.findAll({
      where: {
        guardianPhone: { [Op.ne]: null, [Op.ne]: '' }
      }
    })
    let check1Count = 0
    for (const s of studentsWithPhone) {
      const normalized = normalizePhone(s.guardianPhone)
      const u = await User.findOne({
        where: { phone: normalized, role: 'parent' }
      })
      if (!u) {
        check1Count++
        addRecord(1, 'Student with guardianPhone but no parent User', 'students', s.id, `Name: ${s.name}, Phone: ${s.guardianPhone}`)
      }
    }
    console.log(`[Check 01] Students with guardianPhone but no parent User: ${check1Count}`)

    // Check 2: Students with guardianPhone but no Guardian
    let check2Count = 0
    for (const s of studentsWithPhone) {
      const normalized = normalizePhone(s.guardianPhone)
      const g = await Guardian.findOne({
        where: { phone: normalized }
      })
      if (!g) {
        check2Count++
        addRecord(2, 'Student with guardianPhone but no GuardianProfile', 'students', s.id, `Name: ${s.name}, Phone: ${s.guardianPhone}`)
      }
    }
    console.log(`[Check 02] Students with guardianPhone but no Guardian Profile: ${check2Count}`)

    // Check 3: Students with parent User but no StudentGuardian link
    let check3Count = 0
    for (const s of studentsWithPhone) {
      const normalized = normalizePhone(s.guardianPhone)
      const u = await User.findOne({ where: { phone: normalized, role: 'parent' } })
      if (u) {
        const g = await Guardian.findOne({ where: { userId: u.id } })
        if (g) {
          const link = await StudentGuardian.findOne({
            where: { studentId: s.id, guardianId: g.id }
          })
          if (!link) {
            check3Count++
            addRecord(3, 'Student with parent User but no StudentGuardian link', 'students', s.id, `Name: ${s.name}, Parent Phone: ${s.guardianPhone}, GuardianID: ${g.id}`)
          }
        }
      }
    }
    console.log(`[Check 03] Students with parent User but no StudentGuardian link: ${check3Count}`)

    // Check 4 & 5: Guardians/Users linked to multiple of each other
    const multipleLinks = await Guardian.findAll({
      attributes: ['userId', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
      where: { userId: { [Op.ne]: null } },
      group: ['userId'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })
    let check4Count = 0
    for (const row of multipleLinks) {
      check4Count++
      addRecord(4, 'Guardians linked to multiple User records', 'guardians', 'N/A', `UserId ${row.userId} is linked to ${row.cnt} Guardian records`)
      addRecord(5, 'Users linked to multiple Guardian records', 'users', row.userId, `UserId ${row.userId} is linked to ${row.cnt} Guardian records`)
    }
    console.log(`[Check 04] Guardians linked to multiple User records: ${check4Count}`)
    console.log(`[Check 05] Users linked to multiple Guardian records: ${check4Count}`)

    // Check 6: Duplicate guardian phones
    const dupGPhones = await Guardian.findAll({
      attributes: ['phone', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
      where: { phone: { [Op.ne]: null, [Op.ne]: '' } },
      group: ['phone'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })
    let check6Count = 0
    for (const row of dupGPhones) {
      check6Count++
      const guardians = await Guardian.findAll({ where: { phone: row.phone } })
      guardians.forEach(g => {
        addRecord(6, 'Duplicate guardian phone', 'guardians', g.id, `Phone: ${row.phone}, Name: ${g.name}`)
      })
    }
    console.log(`[Check 06] Duplicate guardian phones: ${check6Count}`)

    // Check 7: Duplicate guardian emails
    const dupGEmails = await Guardian.findAll({
      attributes: ['email', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
      where: { email: { [Op.ne]: null, [Op.ne]: '' } },
      group: ['email'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })
    let check7Count = 0
    for (const row of dupGEmails) {
      check7Count++
      const guardians = await Guardian.findAll({ where: { email: row.email } })
      guardians.forEach(g => {
        addRecord(7, 'Duplicate guardian email', 'guardians', g.id, `Email: ${row.email}, Name: ${g.name}`)
      })
    }
    console.log(`[Check 07] Duplicate guardian emails: ${check7Count}`)

    // Check 8: Duplicate parent phones (role = 'parent')
    const dupParentPhones = await User.findAll({
      attributes: ['phone', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
      where: { role: 'parent', phone: { [Op.ne]: null, [Op.ne]: '' } },
      group: ['phone'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })
    let check8Count = 0
    for (const row of dupParentPhones) {
      check8Count++
      const users = await User.findAll({ where: { phone: row.phone, role: 'parent' } })
      users.forEach(u => {
        addRecord(8, 'Duplicate parent phone', 'users', u.id, `Phone: ${row.phone}, Name: ${u.name}`)
      })
    }
    console.log(`[Check 08] Duplicate parent phones: ${check8Count}`)

    // Check 9: Duplicate parent emails
    const dupParentEmails = await User.findAll({
      attributes: ['email', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
      where: { role: 'parent', email: { [Op.ne]: null, [Op.ne]: '' } },
      group: ['email'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })
    let check9Count = 0
    for (const row of dupParentEmails) {
      check9Count++
      const users = await User.findAll({ where: { email: row.email, role: 'parent' } })
      users.forEach(u => {
        addRecord(9, 'Duplicate parent email', 'users', u.id, `Email: ${row.email}, Name: ${u.name}`)
      })
    }
    console.log(`[Check 09] Duplicate parent emails: ${check9Count}`)

    // Check 10: Students sharing phone but mapped to different guardians
    const studentsByPhone = await Student.findAll({
      attributes: ['guardianPhone', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
      where: { guardianPhone: { [Op.ne]: null, [Op.ne]: '' } },
      group: ['guardianPhone'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })
    let check10Count = 0
    for (const row of studentsByPhone) {
      const students = await Student.findAll({ where: { guardianPhone: row.guardianPhone } })
      const studentIds = students.map(s => s.id)
      const links = await StudentGuardian.findAll({
        where: { studentId: { [Op.in]: studentIds } }
      })
      const uniqueGuardianIds = new Set(links.map(l => l.guardianId))
      if (uniqueGuardianIds.size > 1) {
        check10Count++
        students.forEach(s => {
          const matchLink = links.find(l => l.studentId === s.id)
          addRecord(10, 'Student sharing phone but mapped to different guardian', 'students', s.id, `Phone: ${row.guardianPhone}, Linked GuardianID: ${matchLink ? matchLink.guardianId : 'None'}`)
        })
      }
    }
    console.log(`[Check 10] Students sharing phone but mapped to different guardians: ${check10Count}`)

    // Check 11: StudentGuardian links pointing to inactive students
    const check11Links = await StudentGuardian.findAll({
      include: [{ model: Student, required: false }]
    })
    let check11Count = 0
    for (const link of check11Links) {
      if (!link.Student || !link.Student.isActive) {
        check11Count++
        addRecord(11, 'StudentGuardian link pointing to inactive student', 'student_guardians', link.id, `StudentID: ${link.studentId}, StudentIsActive: ${link.Student ? link.Student.isActive : 'Deleted'}`)
      }
    }
    console.log(`[Check 11] StudentGuardian links pointing to inactive students: ${check11Count}`)

    // Check 12: StudentGuardian links pointing to inactive guardians
    const check12Links = await StudentGuardian.findAll({
      include: [{ model: Guardian, required: false }]
    })
    let check12Count = 0
    for (const link of check12Links) {
      if (!link.Guardian || !link.Guardian.isActive) {
        check12Count++
        addRecord(12, 'StudentGuardian link pointing to inactive guardian', 'student_guardians', link.id, `GuardianID: ${link.guardianId}, GuardianIsActive: ${link.Guardian ? link.Guardian.isActive : 'Deleted'}`)
      }
    }
    console.log(`[Check 12] StudentGuardian links pointing to inactive guardians: ${check12Count}`)

    // Check 13: Parent users with no active children
    const activeParents = await User.findAll({
      where: { role: 'parent', isActive: true }
    })
    let check13Count = 0
    for (const u of activeParents) {
      const g = await Guardian.findOne({ where: { userId: u.id } })
      if (!g) {
        check13Count++
        addRecord(13, 'Parent user with no active children (no Guardian profile)', 'users', u.id, `Name: ${u.name}, Phone: ${u.phone}`)
        continue
      }
      const links = await StudentGuardian.findAll({
        where: { guardianId: g.id },
        include: [{ model: Student, where: { isActive: true }, required: true }]
      })
      if (links.length === 0) {
        check13Count++
        addRecord(13, 'Parent user with no active children', 'users', u.id, `Name: ${u.name}, Phone: ${u.phone}, GuardianID: ${g.id}`)
      }
    }
    console.log(`[Check 13] Parent users with no active children: ${check13Count}`)

    // Check 14: Guardians with no active children
    const activeGuardians = await Guardian.findAll({
      where: { isActive: true }
    })
    let check14Count = 0
    for (const g of activeGuardians) {
      const links = await StudentGuardian.findAll({
        where: { guardianId: g.id },
        include: [{ model: Student, where: { isActive: true }, required: true }]
      })
      if (links.length === 0) {
        check14Count++
        addRecord(14, 'Guardian with no active children', 'guardians', g.id, `Name: ${g.name}, Phone: ${g.phone}`)
      }
    }
    console.log(`[Check 14] Guardians with no active children: ${check14Count}`)

    // Check 15: Students sharing the same admissionNo within the same school
    const dupAdmission = await Student.findAll({
      attributes: ['schoolId', 'admissionNo', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
      group: ['schoolId', 'admissionNo'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })
    let check15Count = 0
    for (const row of dupAdmission) {
      check15Count++
      const students = await Student.findAll({ where: { schoolId: row.schoolId, admissionNo: row.admissionNo } })
      students.forEach(s => {
        addRecord(15, 'Duplicate admission number in school', 'students', s.id, `SchoolId: ${row.schoolId}, AdmissionNo: ${row.admissionNo}, Name: ${s.name}`)
      })
    }
    console.log(`[Check 15] Students sharing same admission number: ${check15Count}`)

    // Check 16: Students sharing the same rollNo within the same class
    const dupRoll = await Student.findAll({
      attributes: ['classId', 'rollNo', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
      where: { classId: { [Op.ne]: null }, rollNo: { [Op.ne]: null } },
      group: ['classId', 'rollNo'],
      having: sequelize.literal('cnt > 1'),
      raw: true
    })
    let check16Count = 0
    for (const row of dupRoll) {
      check16Count++
      const students = await Student.findAll({ where: { classId: row.classId, rollNo: row.rollNo } })
      students.forEach(s => {
        addRecord(16, 'Duplicate roll number in class', 'students', s.id, `ClassId: ${row.classId}, RollNo: ${row.rollNo}, Name: ${s.name}`)
      })
    }
    console.log(`[Check 16] Students sharing same roll number in same class: ${check16Count}`)

    // Export report to CSV
    const csvContent = csvRows.map(row => row.join(',')).join('\n')
    const reportPath = path.join(__dirname, '../production_data_audit_report.csv')
    fs.writeFileSync(reportPath, csvContent, 'utf8')
    console.log(`\nAudit completed successfully. Report exported to: ${reportPath}`)
    process.exit(0)
  } catch (err) {
    console.error('\nAudit run failed:', err)
    process.exit(1)
  }
}

runAudit()
