const {
  sequelize,
  FeeAssignment,
  StudentFinancialAccount,
  StudentFeeAssignmentHistory,
  AcademicYear,
  StudentInstallmentSchedule
} = require('../models')
const feeBackgroundService = require('./feeBackgroundService')

class StudentTransferFeeService {
  /**
   * Transfers a student's fee structure inheritance when changing classes.
   * Closes old assignments, writes audit history, maps the new class assignment, and regenerates schedules.
   */
  async transferStudentFee(studentId, oldClassId, newClassId, userId, schoolId) {
    const t = await sequelize.transaction()
    try {
      // 1. Get active academic year
      const activeYear = await AcademicYear.findOne({
        where: { schoolId, status: 'ACTIVE' },
        transaction: t
      })
      if (!activeYear) {
        throw new Error('No active academic year found for this school.')
      }

      // 2. Get/Create student financial account
      let account = await StudentFinancialAccount.findOne({
        where: { studentId, schoolId },
        transaction: t
      })
      if (!account) {
        account = await StudentFinancialAccount.create({
          studentId,
          schoolId,
          accountNumber: `ACT-${schoolId}-${studentId}`,
          status: 'ACTIVE',
          createdBy: userId
        }, { transaction: t })
      }

      // 3. Find active assignment(s) for the student's financial account in this academic year
      const activeAssignments = await FeeAssignment.findAll({
        where: {
          studentFinancialAccountId: account.id,
          academicYearId: activeYear.id,
          status: 'ACTIVE'
        },
        transaction: t
      })

      // Close them and record in history
      for (const oldA of activeAssignments) {
        await oldA.update({
          status: 'INACTIVE',
          closedAt: new Date(),
          closedBy: userId
        }, { transaction: t })

        await StudentFeeAssignmentHistory.create({
          studentFinancialAccountId: account.id,
          academicYearId: activeYear.id,
          oldFeeAssignmentId: oldA.id,
          newFeeAssignmentId: null,
          action: 'REPLACED',
          effectiveDate: new Date(),
          reason: `Student Class Transfer from Class ID ${oldClassId} to ${newClassId}`,
          createdBy: userId
        }, { transaction: t })
      }

      // 4. Find the active class assignment of the new class
      const newClassAssignment = await FeeAssignment.findOne({
        where: {
          classId: newClassId,
          academicYearId: activeYear.id,
          assignmentType: 'CLASS',
          status: 'ACTIVE',
          schoolId
        },
        transaction: t
      })

      if (newClassAssignment) {
        // Record the new assignment in history
        await StudentFeeAssignmentHistory.create({
          studentFinancialAccountId: account.id,
          academicYearId: activeYear.id,
          oldFeeAssignmentId: null,
          newFeeAssignmentId: newClassAssignment.id,
          action: 'ASSIGNED',
          effectiveDate: new Date(),
          reason: `Student Class Transfer inheritance from Class ID ${newClassId}`,
          createdBy: userId
        }, { transaction: t })
      }

      await t.commit()

      // 5. Asynchronously trigger schedule snapshots recreation
      if (newClassAssignment) {
        await feeBackgroundService.generateSchedulesForStudent(account.id, newClassAssignment.id)
      } else {
        // Clear schedules if the new class has no assigned structure
        await StudentInstallmentSchedule.destroy({
          where: {
            studentFinancialAccountId: account.id,
            academicYearId: activeYear.id
          }
        })
      }

      console.log(`[StudentTransferFeeService] Completed transfer for student ${studentId} from class ${oldClassId} to ${newClassId}`)
    } catch (err) {
      await t.rollback()
      throw err
    }
  }
}

module.exports = new StudentTransferFeeService()
