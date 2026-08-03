require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })
const { School, Class, Student, Teacher, Guardian, StudentGuardian, User, Attendance, Assessment, Fee, Mark } = require('../models')
const { Op } = require('sequelize')

async function run() {
  try {
    console.log('=== Sikshalaya Seed Cleanup Preview ===\n')

    const schools = await School.findAll({
      order: [['id', 'ASC']]
    })

    if (schools.length === 0) {
      console.log('No schools found in the database.')
      return
    }

    for (const school of schools) {
      console.log(`--------------------------------------------------`)
      console.log(`School ID:   ${school.id}`)
      console.log(`Name:        ${school.name}`)
      console.log(`City/State:  ${school.city || '—'}, ${school.state || '—'}`)
      console.log(`--------------------------------------------------`)

      // 1. Classes
      const classCount = await Class.count({ where: { schoolId: school.id } })
      const classIds = (await Class.findAll({ where: { schoolId: school.id }, attributes: ['id'] })).map(c => c.id)

      // 2. Students
      const studentCount = await Student.count({ where: { schoolId: school.id } })
      const studentIds = (await Student.findAll({ where: { schoolId: school.id }, attributes: ['id'] })).map(s => s.id)

      // 3. Teachers
      const teacherCount = await Teacher.count({ where: { schoolId: school.id } })

      // 4. Guardians
      // Guardians are linked to students in this school
      const guardianLinks = await StudentGuardian.findAll({
        where: { studentId: { [Op.in]: studentIds } },
        attributes: ['guardianId'],
        group: ['guardianId']
      })
      const guardianIds = guardianLinks.map(l => l.guardianId)
      const guardianCount = guardianIds.length

      // 5. Parents (Users with role 'parent' linked to these guardians)
      let parentCount = 0
      if (guardianCount > 0) {
        const guardiansList = await Guardian.findAll({
          where: { id: { [Op.in]: guardianIds } },
          attributes: ['userId']
        })
        const parentUserIds = guardiansList.map(g => g.userId).filter(Boolean)
        parentCount = await User.count({
          where: {
            id: { [Op.in]: parentUserIds },
            role: 'parent'
          }
        })
      }

      // 6. Attendance sheets
      const attendanceCount = await Attendance.count({ where: { schoolId: school.id } })

      // 7. Assessments
      const assessmentCount = await Assessment.count({ where: { schoolId: school.id } })
      const assessmentIds = (await Assessment.findAll({ where: { schoolId: school.id }, attributes: ['id'] })).map(a => a.id)

      // 8. Fees
      const feeCount = await Fee.count({ where: { schoolId: school.id } })

      // 9. Marks
      const markCount = await Mark.count({
        where: {
          [Op.or]: [
            { studentId: { [Op.in]: studentIds } },
            { assessmentId: { [Op.in]: assessmentIds } }
          ]
        }
      })

      console.log(`Classes:             ${classCount}`)
      console.log(`Students:            ${studentCount}`)
      console.log(`Teachers:            ${teacherCount}`)
      console.log(`Guardians:           ${guardianCount}`)
      console.log(`Parent Users:        ${parentCount}`)
      console.log(`Attendance Sheets:   ${attendanceCount}`)
      console.log(`Assessments:         ${assessmentCount}`)
      console.log(`Fee Invoices:        ${feeCount}`)
      console.log(`Mark Entries:        ${markCount}`)
      console.log(`\n`)
    }

    // Print orphans or metadata not tied directly to schools (if any)
    console.log(`==================================================`)
    const totalUsers = await User.count()
    const parentCount = await User.count({ where: { role: 'parent' } })
    const teacherCount = await User.count({ where: { role: 'teacher' } })
    const principalCount = await User.count({ where: { role: 'principal' } })
    const superadminCount = await User.count({ where: { role: 'superadmin' } })
    
    console.log(`Total Users in DB:             ${totalUsers}`)
    console.log(`- Parent Users:                ${parentCount}`)
    console.log(`- Teacher Users:               ${teacherCount}`)
    console.log(`- Principal Users:             ${principalCount}`)
    console.log(`- Superadmin Users:            ${superadminCount}`)
    console.log(`==================================================`)

  } catch (err) {
    console.error('Error running seed cleanup preview:', err)
  } finally {
    process.exit()
  }
}

run()
