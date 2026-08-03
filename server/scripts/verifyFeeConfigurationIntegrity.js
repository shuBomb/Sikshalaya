require('dotenv').config({ path: require('path').join(__dirname, '../.env') })
const { connectDB, sequelize } = require('../config/db')
const {
  AcademicYear,
  FinancialSettings,
  FeeHead,
  FeeStructure,
  FeeStructureItem,
  Student,
  Class,
  StudentFinancialAccount,
  FeeAssignment,
  StudentInstallmentSchedule
} = require('../models')

async function runIntegrityAudit() {
  console.log('🔍 Starting Sikshalaya Fee Configuration Integrity Audit...')
  await connectDB()

  let errorCount = 0
  let warningCount = 0
  let passCount = 0

  const report = (type, message) => {
    if (type === 'ERROR') {
      errorCount++
      console.log(`❌ [ERROR] ${message}`)
    } else if (type === 'WARN') {
      warningCount++
      console.log(`⚠️  [WARN] ${message}`)
    } else {
      passCount++
      console.log(`✅ [PASS] ${message}`)
    }
  }

  try {
    // 1. Audit Academic Years
    console.log('\n--- 1. Academic Year Audits ---')
    const activeYears = await AcademicYear.findAll({ where: { status: 'ACTIVE' } })
    if (activeYears.length === 0) {
      report('ERROR', 'No ACTIVE Academic Year found. Billing cannot function.')
    } else if (activeYears.length > 1) {
      report('ERROR', `Multiple ACTIVE Academic Years found (${activeYears.length}). Violates isolation rule.`)
    } else {
      report('PASS', `Single ACTIVE Academic Year configured: "${activeYears[0].name}"`)
    }

    const activeYear = activeYears[0]

    // 2. Audit Financial Settings
    console.log('\n--- 2. Financial Settings Audits ---')
    if (activeYear) {
      const settings = await FinancialSettings.findOne({ where: { schoolId: activeYear.schoolId } })
      if (!settings) {
        report('ERROR', `No Financial Settings found for school ID ${activeYear.schoolId}`)
      } else {
        report('PASS', `Financial Settings configured correctly: Receipt Prefix "${settings.receiptPrefix}", Currency "${settings.currency}"`)
      }
    }

    // 3. Audit Fee Structures & Item Percentages
    console.log('\n--- 3. Fee Structure Audits ---')
    const activeStructures = await FeeStructure.findAll({
      where: activeYear ? { schoolId: activeYear.schoolId, academicYearId: activeYear.id, status: 'ACTIVE' } : {},
      include: [{ model: FeeStructureItem, as: 'items' }]
    })

    if (activeStructures.length === 0) {
      report('WARN', 'No ACTIVE Fee Structures found for the current academic year.')
    }

    for (const structure of activeStructures) {
      const schedule = structure.installmentSchedule || []
      const totalPercentage = schedule.reduce((sum, inst) => sum + parseFloat(inst.percentage || 0), 0)
      if (Math.abs(totalPercentage - 100) > 0.01) {
        report('ERROR', `Structure "${structure.name}" installment schedule percentages sum to ${totalPercentage}%, expected 100%.`)
      } else {
        report('PASS', `Structure "${structure.name}" installment schedule sum is exactly 100%`)
      }

      if (!structure.items || structure.items.length === 0) {
        report('ERROR', `Structure "${structure.name}" has no Fee Head items assigned.`)
      } else {
        report('PASS', `Structure "${structure.name}" has ${structure.items.length} item(s) mapped`)
      }
    }

    // 4. Audit Student Financial Account Coverage
    console.log('\n--- 4. Student Account & Coverage Audits ---')
    if (activeYear) {
      const activeStudents = await Student.findAll({ where: { schoolId: activeYear.schoolId, isActive: true } })
      console.log(`Auditing ${activeStudents.length} active students...`)

      for (const student of activeStudents) {
        const account = await StudentFinancialAccount.findOne({ where: { studentId: student.id, schoolId: activeYear.schoolId } })
        if (!account) {
          report('ERROR', `Active student "${student.name}" (ID: ${student.id}) has no StudentFinancialAccount created.`)
          continue
        }

        if (account.status !== 'ACTIVE') {
          report('WARN', `Account ${account.accountNumber} for active student "${student.name}" is ${account.status}`)
        }

        // Check if student has active override assignment or class assignment
        const override = await FeeAssignment.findOne({
          where: {
            studentFinancialAccountId: account.id,
            academicYearId: activeYear.id,
            assignmentType: 'STUDENT',
            status: 'ACTIVE'
          }
        })

        let classAssignment = null
        if (student.classId) {
          classAssignment = await FeeAssignment.findOne({
            where: {
              classId: student.classId,
              academicYearId: activeYear.id,
              assignmentType: 'CLASS',
              status: 'ACTIVE'
            }
          })
        }

        if (!override && !classAssignment) {
          report('WARN', `Student "${student.name}" has no active fee assignment (Class or Student Override) for this year.`)
        } else {
          const activeAssignment = override || classAssignment
          // Check if schedules exist
          const schedules = await StudentInstallmentSchedule.findAll({
            where: {
              studentFinancialAccountId: account.id,
              academicYearId: activeYear.id,
              feeAssignmentId: activeAssignment.id
            }
          })

          if (schedules.length === 0) {
            report('ERROR', `Student "${student.name}" has active assignment but NO generated installment schedules.`)
          } else {
            // Verify schedule totals match structure total
            const structureId = activeAssignment.feeStructureId
            const items = await FeeStructureItem.findAll({ where: { feeStructureId: structureId } })
            const structureTotal = items.reduce((sum, item) => sum + parseFloat(item.amount), 0)
            const scheduleTotal = schedules.reduce((sum, sch) => sum + parseFloat(sch.plannedAmount), 0)

            if (Math.abs(structureTotal - scheduleTotal) > 0.05) {
              report('ERROR', `Student "${student.name}" schedule total (${scheduleTotal}) mismatches fee structure total (${structureTotal}).`)
            }
          }
        }
      }
    }

    console.log('\n--- 5. Audit Integrity Summary ---')
    console.log(`Passes:   ${passCount}`)
    console.log(`Warnings: ${warningCount}`)
    console.log(`Errors:   ${errorCount}`)

    if (errorCount > 0) {
      console.log('\n❌ Audit FAILED. Relational errors detected. Fix issues before production rollout.')
      process.exit(1)
    } else {
      console.log('\n🎉 Audit PASSED. Database and fee configurations are fully compliant and ready for Phase 2 Payments.')
      process.exit(0)
    }

  } catch (err) {
    console.error('❌ Diagnostic tool crashed:', err)
    process.exit(1)
  }
}

runIntegrityAudit()
