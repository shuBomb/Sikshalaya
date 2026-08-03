require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const fs = require('fs')
const path = require('path')
const { connectDB, sequelize } = require('../config/db')
const {
  Student,
  Class,
  StudentFinancialAccount,
  FeeAssignment,
  AcademicYear
} = require('../models')
const feeBackgroundService = require('../services/feeBackgroundService')

async function runMigration() {
  const isDryRun = process.argv.includes('--dry-run')
  console.log(`🚀 Starting Production Fee Migration Script... [Dry Run: ${isDryRun}]`)

  await connectDB()

  // Find active academic year
  const activeYear = await AcademicYear.findOne({ where: { status: 'ACTIVE' } })
  if (!activeYear) {
    console.error('❌ No active academic year found in the system. Please configure an active academic year first.')
    process.exit(1)
  }
  console.log(`Active Academic Year: ${activeYear.name} (ID: ${activeYear.id})`)

  // Find all active students
  const students = await Student.findAll({
    where: { isActive: true },
    include: [Class]
  })

  console.log(`Found ${students.length} active student(s) to process.`)

  const reportRows = [
    ['Student ID', 'Student Name', 'Class Name', 'Created Account', 'Already Exists', 'Skipped', 'Failed', 'Failure Reason']
  ]

  let successCount = 0
  let alreadyExistsCount = 0
  let failedCount = 0

  for (const student of students) {
    const studentId = student.id
    const studentName = student.name
    const className = student.Class ? `${student.Class.name}-${student.Class.section}` : 'N/A'
    const schoolId = student.schoolId

    let createdAccount = 'No'
    let alreadyExists = 'No'
    let skipped = 'No'
    let failed = 'No'
    let failureReason = ''

    const transaction = await sequelize.transaction()
    try {
      // 1. Check if account already exists
      let account = await StudentFinancialAccount.findOne({
        where: { studentId, schoolId },
        transaction
      })

      if (account) {
        alreadyExists = 'Yes'
        alreadyExistsCount++
      } else {
        if (!isDryRun) {
          account = await StudentFinancialAccount.create({
            schoolId,
            studentId,
            accountNumber: `ACT-${schoolId}-${studentId}`,
            status: 'ACTIVE',
            createdBy: 1 // Default system user/admin
          }, { transaction })
          createdAccount = 'Yes'
        } else {
          createdAccount = 'Yes (Simulated)'
        }
        successCount++
      }

      // 2. Check if a class-level assignment exists for their class
      if (student.classId) {
        const classAssignment = await FeeAssignment.findOne({
          where: {
            schoolId,
            classId: student.classId,
            assignmentType: 'CLASS',
            status: 'ACTIVE',
            academicYearId: activeYear.id
          },
          transaction
        })

        if (classAssignment) {
          if (!isDryRun) {
            // Check student override
            const override = await FeeAssignment.findOne({
              where: {
                studentFinancialAccountId: account.id,
                academicYearId: activeYear.id,
                assignmentType: 'STUDENT',
                status: 'ACTIVE'
              },
              transaction
            })

            if (!override) {
              // Generate schedules for student account on this assignment
              // Run inside transaction or separately? Since background generation handles transaction,
              // we can invoke the background generation. However, since we are seeding/migrating,
              // let's invoke it synchronously using the helper to ensure it completes.
              await feeBackgroundService.generateSchedulesForStudent(account.id, classAssignment.id)
            } else {
              skipped = 'Yes'
              failureReason = 'Skipped schedule generation: Student override assignment exists'
            }
          } else {
            console.log(`[Dry Run] Would generate schedule for ${studentName} under assignment ID ${classAssignment.id}`)
          }
        }
      }

      await transaction.commit()
    } catch (err) {
      await transaction.rollback()
      failed = 'Yes'
      failedCount++
      failureReason = err.message || err.toString()
      console.error(`❌ Failed migrating student ${studentName}:`, err)
    }

    reportRows.push([
      studentId,
      studentName,
      className,
      createdAccount,
      alreadyExists,
      skipped,
      failed,
      failureReason
    ])
  }

  // Write execution report as CSV
  const csvContent = reportRows.map(row => row.map(val => `"${String(val).replace(/"/g, '""')}"`).join(',')).join('\n')
  const reportPath = path.join(__dirname, '../production_fees_migration_report.csv')
  fs.writeFileSync(reportPath, csvContent)

  console.log('\nMigration complete!')
  console.log(`- Created Accounts: ${successCount}`)
  console.log(`- Already Had Accounts: ${alreadyExistsCount}`)
  console.log(`- Failed: ${failedCount}`)
  console.log(`Report exported to: ${reportPath}`)

  process.exit(0)
}

runMigration()
