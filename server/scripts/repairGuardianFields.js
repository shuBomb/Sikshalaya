require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const { sequelize } = require('../config/db')
const { Student, StudentGuardian, Guardian, User } = require('../models')

async function runRepair() {
  const transaction = await sequelize.transaction()
  try {
    console.log('--- STARTING GUARDIAN FIELDS REPAIR SCRIPT ---')
    
    // Fetch all StudentGuardian relations
    const relations = await StudentGuardian.findAll({ transaction })
    console.log(`Found ${relations.length} Student-Guardian relations.`)

    let updatedCount = 0

    for (const rel of relations) {
      const guardian = await Guardian.findByPk(rel.guardianId, {
        include: [{ model: User, as: 'user' }],
        transaction
      })

      if (!guardian) {
        console.warn(`Warning: Guardian ID ${rel.guardianId} linked to Student ID ${rel.studentId} does not exist.`)
        continue
      }

      const sourceName = guardian.name
      const sourcePhone = guardian.phone
      const sourceEmail = (guardian.user && guardian.user.email) || guardian.email

      // Fetch the current student record to see if it needs update
      const student = await Student.findByPk(rel.studentId, { transaction })
      if (!student) {
        console.warn(`Warning: Student ID ${rel.studentId} does not exist.`)
        continue
      }

      const needsUpdate = 
        student.guardianName !== sourceName ||
        student.guardianPhone !== sourcePhone ||
        student.guardianEmail !== sourceEmail

      if (needsUpdate) {
        console.log(`Syncing Student ID ${student.id} (${student.name}):`)
        console.log(`  Name:  "${student.guardianName}" -> "${sourceName}"`)
        console.log(`  Phone: "${student.guardianPhone}" -> "${sourcePhone}"`)
        console.log(`  Email: "${student.guardianEmail}" -> "${sourceEmail}"`)

        await student.update({
          guardianName: sourceName,
          guardianPhone: sourcePhone,
          guardianEmail: sourceEmail
        }, { transaction })

        updatedCount++
      }
    }

    await transaction.commit()
    console.log(`\nRepair completed successfully! Total student records updated: ${updatedCount}`)
    process.exit(0)
  } catch (err) {
    if (transaction && !transaction.finished) {
      await transaction.rollback()
    }
    console.error('Error running repair script:', err)
    process.exit(1)
  }
}

runRepair()
