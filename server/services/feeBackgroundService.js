const { sequelize } = require('../config/db')
const {
  FeeAssignment,
  FeeStructure,
  FeeStructureItem,
  FeeHead,
  AcademicYear,
  StudentInstallmentSchedule,
  StudentFinancialAccount,
  Student,
  StudentFeeAssignmentHistory,
  FeeBackgroundJob
} = require('../models')

/**
 * FeeBackgroundService
 * Handles asynchronous background jobs for the Fee Management module.
 */
class FeeBackgroundService {
  /**
   * Helper to create the initial background job entry
   */
  async createJobRecord(assignmentId) {
    try {
      const assignment = await FeeAssignment.findByPk(assignmentId)
      if (assignment) {
        return await FeeBackgroundJob.create({
          schoolId: assignment.schoolId,
          assignmentId: assignmentId,
          jobType: 'SCHEDULE_GENERATION',
          status: 'QUEUED',
          retryCount: 0
        })
      }
    } catch (err) {
      console.error('[FeeBackgroundService] Failed to create job record:', err)
    }
    return null
  }

  /**
   * Queue schedule generation for a given assignment with retries
   * @param {number} assignmentId 
   */
  queueScheduleGeneration(assignmentId) {
    setImmediate(async () => {
      const jobRecord = await this.createJobRecord(assignmentId)
      const maxRetries = 3
      let success = false
      let attempts = 0

      while (attempts <= maxRetries && !success) {
        attempts++
        const startTime = new Date()
        try {
          if (jobRecord) {
            await jobRecord.update({
              status: attempts > 1 ? 'RETRYING' : 'RUNNING',
              startedAt: startTime,
              retryCount: attempts - 1
            })
          }

          await this.generateSchedulesForAssignment(assignmentId)
          success = true
          
          const endTime = new Date()
          if (jobRecord) {
            await jobRecord.update({
              status: 'COMPLETED',
              completedAt: endTime,
              durationMs: endTime - startTime
            })
          }
        } catch (err) {
          const endTime = new Date()
          console.error(`[FeeBackgroundService] Attempt ${attempts} failed for assignment ${assignmentId}:`, err)
          if (attempts > maxRetries) {
            if (jobRecord) {
              await jobRecord.update({
                status: 'FAILED',
                errorMessage: err.message || err.toString(),
                completedAt: endTime,
                durationMs: endTime - startTime
              })
            }
          } else {
            // Wait 1 second before retry
            await new Promise(resolve => setTimeout(resolve, 1000))
          }
        }
      }
    })
  }

  /**
   * Core generator function for schedule snapshots
   * @param {number} assignmentId 
   */
  async generateSchedulesForAssignment(assignmentId) {
    const t = await sequelize.transaction()
    try {
      const assignment = await FeeAssignment.findByPk(assignmentId, { transaction: t })
      if (!assignment || assignment.status !== 'ACTIVE') {
        await t.rollback()
        return
      }

      const structure = await FeeStructure.findByPk(assignment.feeStructureId, { transaction: t })
      const items = await FeeStructureItem.findAll({
        where: { feeStructureId: assignment.feeStructureId },
        include: [{ model: FeeHead, as: 'feeHead' }],
        transaction: t
      })
      const academicYear = await AcademicYear.findByPk(assignment.academicYearId, { transaction: t })

      const installments = structure.installmentSchedule || [
        { sequence: 1, name: 'Annual', percentage: 100, dueDate: academicYear.startDate }
      ]

      if (assignment.assignmentType === 'STUDENT') {
        // Enforce immutability: Since we generate the new schedule, we clean up the previous ones
        // only if they were part of an inactive/superseded structure. To prevent overwriting
        // already settled/collected records later (Phase 2), we only destroy unpaid/draft slots
        // for the active assignment. Since we are in Phase 1 (no payments exist yet), we can safely
        // clear them.
        await StudentInstallmentSchedule.destroy({
          where: {
            studentFinancialAccountId: assignment.studentFinancialAccountId,
            academicYearId: assignment.academicYearId
          },
          transaction: t
        })

        // Generate snapshots
        const scheduleRecords = []
        for (const item of items) {
          const totalHeadAmount = parseFloat(item.amount)
          let distributed = 0
          for (let i = 0; i < installments.length; i++) {
            const inst = installments[i]
            const isLast = i === installments.length - 1
            let instAmount = 0
            if (isLast) {
              instAmount = totalHeadAmount - distributed
            } else {
              instAmount = Math.round(totalHeadAmount * (parseFloat(inst.percentage || 0) / 100) * 100) / 100
              distributed += instAmount
            }

            scheduleRecords.push({
              studentFinancialAccountId: assignment.studentFinancialAccountId,
              academicYearId: assignment.academicYearId,
              feeAssignmentId: assignment.id,
              sequence: inst.sequence,
              dueDate: inst.dueDate,
              feeHeadName: item.feeHead.name,
              plannedAmount: instAmount,
              structureVersion: structure.version,
              installmentName: inst.name,
              createdBy: assignment.createdBy,
              schoolId: assignment.schoolId,
              generatorVersion: '1.0.0'
            })
          }
        }
        await StudentInstallmentSchedule.bulkCreate(scheduleRecords, { transaction: t })

      } else if (assignment.assignmentType === 'CLASS') {
        // Find all students in class
        const students = await Student.findAll({
          where: { classId: assignment.classId, schoolId: assignment.schoolId, isActive: true },
          transaction: t
        })

        for (const student of students) {
          let account = await StudentFinancialAccount.findOne({
            where: { studentId: student.id, schoolId: assignment.schoolId },
            transaction: t
          })
          if (!account) {
            account = await StudentFinancialAccount.create({
              studentId: student.id,
              schoolId: assignment.schoolId,
              accountNumber: `ACT-${assignment.schoolId}-${student.id}`,
              status: 'ACTIVE',
              createdBy: assignment.createdBy
            }, { transaction: t })
          }

          // Check student override
          const hasOverride = await FeeAssignment.findOne({
            where: {
              studentFinancialAccountId: account.id,
              academicYearId: assignment.academicYearId,
              assignmentType: 'STUDENT',
              status: 'ACTIVE'
            },
            transaction: t
          })
          if (hasOverride) continue // Skip if student has override

          // Close other active class assignments for this student
          const activeClassAssigns = await FeeAssignment.findAll({
            where: {
              studentFinancialAccountId: account.id,
              academicYearId: assignment.academicYearId,
              assignmentType: 'CLASS',
              status: 'ACTIVE'
            },
            transaction: t
          })
          for (const oldA of activeClassAssigns) {
            if (oldA.id === assignment.id) continue
            await oldA.update({ status: 'INACTIVE', closedAt: new Date(), closedBy: assignment.createdBy }, { transaction: t })
            await StudentFeeAssignmentHistory.create({
              studentFinancialAccountId: account.id,
              academicYearId: assignment.academicYearId,
              oldFeeAssignmentId: oldA.id,
              newFeeAssignmentId: assignment.id,
              action: 'REPLACED',
              effectiveDate: assignment.effectiveDate,
              reason: 'Class Assignment Shift',
              createdBy: assignment.createdBy
            }, { transaction: t })
          }

          // Clear existing schedules for this year
          await StudentInstallmentSchedule.destroy({
            where: {
              studentFinancialAccountId: account.id,
              academicYearId: assignment.academicYearId
            },
            transaction: t
          })

          // Generate snapshots
          const scheduleRecords = []
          for (const item of items) {
            const totalHeadAmount = parseFloat(item.amount)
            let distributed = 0
            for (let i = 0; i < installments.length; i++) {
              const inst = installments[i]
              const isLast = i === installments.length - 1
              let instAmount = 0
              if (isLast) {
                instAmount = totalHeadAmount - distributed
              } else {
                instAmount = Math.round(totalHeadAmount * (parseFloat(inst.percentage || 0) / 100) * 100) / 100
                distributed += instAmount
              }

              scheduleRecords.push({
                studentFinancialAccountId: account.id,
                academicYearId: assignment.academicYearId,
                feeAssignmentId: assignment.id,
                sequence: inst.sequence,
                dueDate: inst.dueDate,
                feeHeadName: item.feeHead.name,
                plannedAmount: instAmount,
                structureVersion: structure.version,
                installmentName: inst.name,
                createdBy: assignment.createdBy,
                schoolId: assignment.schoolId,
                generatorVersion: '1.0.0'
              })
            }
          }
          await StudentInstallmentSchedule.bulkCreate(scheduleRecords, { transaction: t })
        }
      }

      await t.commit()
      console.log(`[Background Task] Successfully generated schedules for assignment ${assignmentId}`)
    } catch (err) {
      await t.rollback()
      throw err
    }
  }

  /**
   * Generates schedules specifically for a single student transferring to a class.
   */
  async generateSchedulesForStudent(studentFinancialAccountId, classAssignmentId) {
    const t = await sequelize.transaction()
    try {
      const assignment = await FeeAssignment.findByPk(classAssignmentId, { transaction: t })
      if (!assignment || assignment.status !== 'ACTIVE') {
        await t.rollback()
        return
      }

      const structure = await FeeStructure.findByPk(assignment.feeStructureId, { transaction: t })
      const items = await FeeStructureItem.findAll({
        where: { feeStructureId: assignment.feeStructureId },
        include: [{ model: FeeHead, as: 'feeHead' }],
        transaction: t
      })
      const academicYear = await AcademicYear.findByPk(assignment.academicYearId, { transaction: t })

      const installments = structure.installmentSchedule || [
        { sequence: 1, name: 'Annual', percentage: 100, dueDate: academicYear.startDate }
      ]

      // Enforce immutability: destroy existing schedules for this academic year
      await StudentInstallmentSchedule.destroy({
        where: {
          studentFinancialAccountId,
          academicYearId: assignment.academicYearId
        },
        transaction: t
      })

      // Generate snapshots
      const scheduleRecords = []
      for (const item of items) {
        const totalHeadAmount = parseFloat(item.amount)
        let distributed = 0
        for (let i = 0; i < installments.length; i++) {
          const inst = installments[i]
          const isLast = i === installments.length - 1
          let instAmount = 0
          if (isLast) {
            instAmount = totalHeadAmount - distributed
          } else {
            instAmount = Math.round(totalHeadAmount * (parseFloat(inst.percentage || 0) / 100) * 100) / 100
            distributed += instAmount
          }

          scheduleRecords.push({
            studentFinancialAccountId,
            academicYearId: assignment.academicYearId,
            feeAssignmentId: assignment.id,
            sequence: inst.sequence,
            dueDate: inst.dueDate,
            feeHeadName: item.feeHead.name,
            plannedAmount: instAmount,
            structureVersion: structure.version,
            installmentName: inst.name,
            createdBy: assignment.createdBy,
            schoolId: assignment.schoolId,
            generatorVersion: '1.0.0'
          })
        }
      }
      await StudentInstallmentSchedule.bulkCreate(scheduleRecords, { transaction: t })

      await t.commit()
      console.log(`[Background Task] Successfully generated schedules for student account ${studentFinancialAccountId} on assignment ${classAssignmentId}`)
    } catch (err) {
      await t.rollback()
      throw err
    }
  }
}

module.exports = new FeeBackgroundService()
