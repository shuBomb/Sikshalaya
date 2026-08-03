import re

with open('server/services/feeLedgerService.js', 'r') as f:
    content = f.read()

new_content = """const { StudentFeeLedger, StudentInstallmentSchedule, FeePayment, FeePaymentAllocation, FeeConcession, FeeAssignment, LateFeeRule } = require('../models')
const { Op } = require('sequelize')
const { sequelize } = require('../config/db')

/**
 * Calculates late fee for a single installment.
 */
function calculateInstallmentLateFee(rule, remainingPrincipal, dueDateStr, currentDateStr) {
  if (!rule || remainingPrincipal <= 0) return 0.00;
  
  const due = new Date(dueDateStr);
  due.setHours(0,0,0,0);
  const current = new Date(currentDateStr);
  current.setHours(0,0,0,0);
  
  const daysLate = Math.floor((current - due) / (1000 * 60 * 60 * 24));
  const effectiveLateDays = Math.max(0, daysLate - (rule.gracePeriodDays || 0));
  
  if (effectiveLateDays <= 0) return 0.00;

  let penalty = 0;
  const rate = parseFloat(rule.rateValue || 0);
  
  switch (rule.calculationType) {
    case 'FLAT':
      penalty = rate;
      break;
    case 'PERCENTAGE':
      penalty = (remainingPrincipal * rate) / 100;
      break;
    case 'PER_DAY':
      penalty = rate * effectiveLateDays;
      break;
    case 'PER_WEEK':
      penalty = rate * Math.floor(effectiveLateDays / 7);
      break;
  }
  
  const maxCap = rule.maxCap ? parseFloat(rule.maxCap) : null;
  if (maxCap !== null && maxCap > 0) {
    penalty = Math.min(penalty, maxCap);
  }
  
  return Math.round(penalty * 100) / 100;
}

/**
 * Recalculate a student's ledger synchronously inside an optional transaction.
 */
async function recalculateNow(studentFinancialAccountId, academicYearId, transaction = null) {
  const localTransaction = !transaction ? await sequelize.transaction() : null
  const tx = transaction || localTransaction

  try {
    // 1. Fetch schedules
    const schedules = await StudentInstallmentSchedule.findAll({
      where: { studentFinancialAccountId, academicYearId },
      order: [['dueDate', 'ASC'], ['sequence', 'ASC']],
      transaction: tx
    })

    const totalCharges = schedules.reduce((sum, s) => sum + parseFloat(s.plannedAmount || 0), 0)

    // 2. Fetch concessions
    const concessions = await FeeConcession.findAll({
      where: { studentFinancialAccountId, academicYearId },
      transaction: tx
    })
    const totalDiscount = concessions.reduce((sum, c) => sum + parseFloat(c.calculatedAmount || 0), 0)

    // 3. Fetch successful payments
    const payments = await FeePayment.findAll({
      where: {
        studentFinancialAccountId,
        academicYearId,
        status: 'SUCCESS'
      },
      order: [['paymentDate', 'DESC'], ['id', 'DESC']],
      transaction: tx
    })

    const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0)
    const lastPaymentDate = payments.length > 0 ? payments[0].paymentDate : null

    // 4. Calculate installment allocation and status
    const scheduleIds = schedules.map(s => s.id)
    const allocations = scheduleIds.length ? await FeePaymentAllocation.findAll({
      where: { installmentScheduleId: { [Op.in]: scheduleIds } },
      include: [
        {
          model: FeePayment,
          as: 'payment',
          where: { status: 'SUCCESS' }
        }
      ],
      transaction: tx
    }) : []

    const paidPrincipalMap = {}
    const paidLateFeeMap = {}
    
    allocations.forEach(alloc => {
      const id = alloc.installmentScheduleId
      // Fallback to allocatedAmount for backward compatibility
      const pComp = alloc.principalComponent !== undefined && alloc.principalComponent !== null ? parseFloat(alloc.principalComponent) : parseFloat(alloc.allocatedAmount || 0)
      const lComp = alloc.lateFeeComponent !== undefined && alloc.lateFeeComponent !== null ? parseFloat(alloc.lateFeeComponent) : 0
      
      paidPrincipalMap[id] = (paidPrincipalMap[id] || 0) + pComp
      paidLateFeeMap[id] = (paidLateFeeMap[id] || 0) + lComp
    })

    // Prepare late fee rules map
    const assignmentIds = [...new Set(schedules.map(s => s.feeAssignmentId))]
    const assignments = assignmentIds.length ? await FeeAssignment.findAll({
      where: { id: { [Op.in]: assignmentIds } },
      transaction: tx
    }) : []
    const structureIds = [...new Set(assignments.map(a => a.feeStructureId))]
    const rules = structureIds.length ? await LateFeeRule.findAll({
      where: { feeStructureId: { [Op.in]: structureIds }, isActive: true },
      transaction: tx
    }) : []
    
    const ruleMap = {}
    assignments.forEach(a => {
      const rule = rules.find(r => r.feeStructureId === a.feeStructureId)
      if (rule) ruleMap[a.id] = rule
    })

    let hasOverdue = false
    const todayStr = new Date().toISOString().split('T')[0]
    let discountAcc = 0
    let totalLateFee = 0
    let totalPrincipalPaid = 0

    // To track schedule updates
    const schedulesToUpdate = []

    for (let i = 0; i < schedules.length; i++) {
      const s = schedules[i]
      const planned = parseFloat(s.plannedAmount || 0)

      let discount = 0
      if (totalCharges > 0) {
        if (i === schedules.length - 1) {
          discount = totalDiscount - discountAcc
        } else {
          discount = Math.round(((planned / totalCharges) * totalDiscount) * 100) / 100
          discountAcc += discount
        }
      }

      const netPlanned = Math.max(0, planned - discount)
      const paidPrincipal = paidPrincipalMap[s.id] || 0
      const remainingPrincipal = Math.max(0, netPlanned - paidPrincipal)
      
      totalPrincipalPaid += paidPrincipal

      if (s.dueDate < todayStr && remainingPrincipal > 0.01) {
        hasOverdue = true
      }
      
      // Calculate dynamic late fee
      const rule = ruleMap[s.feeAssignmentId]
      let dynamicLateFee = s.dueDate < todayStr ? calculateInstallmentLateFee(rule, remainingPrincipal, s.dueDate, todayStr) : 0.00
      
      // The total accrued late fee for this installment is what's dynamically calculated NOW PLUS what was ALREADY paid towards late fees in the past.
      // Wait, if remainingPrincipal is 0, dynamicLateFee is 0. But if they paid late fees in the past, that is still accrued.
      // actually accruedLateFee is the sum of (unpaid late fee + paid late fee).
      const paidLate = paidLateFeeMap[s.id] || 0
      let totalAccruedForSchedule = paidLate + dynamicLateFee
      
      // We update the schedule if it changed
      if (parseFloat(s.accruedLateFee || 0) !== totalAccruedForSchedule) {
        schedulesToUpdate.push({
          schedule: s,
          accruedLateFee: totalAccruedForSchedule,
          lateFeeCalculatedAt: new Date()
        })
      }
      
      totalLateFee += totalAccruedForSchedule
    }
    
    // Perform bulk updates on schedules
    for (const item of schedulesToUpdate) {
      await item.schedule.update({
        accruedLateFee: item.accruedLateFee,
        lateFeeCalculatedAt: item.lateFeeCalculatedAt
      }, { transaction: tx })
    }

    const totalPrincipalDue = totalCharges - totalDiscount
    const totalPrincipalOutstanding = Math.max(0, totalPrincipalDue - totalPrincipalPaid)
    
    const totalPaidLateFee = Object.values(paidLateFeeMap).reduce((a, b) => a + b, 0)
    const outstandingLateFee = Math.max(0, totalLateFee - totalPaidLateFee)

    const grandTotalOutstanding = totalPrincipalOutstanding + outstandingLateFee
    const totalOutstanding = grandTotalOutstanding // Backward compatibility alias

    let status = 'CURRENT'
    if (grandTotalOutstanding <= 0.01) {
      status = 'PAID'
    } else if (hasOverdue) {
      status = 'OVERDUE'
    } else if (totalPaid > 0) {
      status = 'PARTIALLY_PAID'
    }

    // 5. Upsert StudentFeeLedger
    let ledger = await StudentFeeLedger.findOne({
      where: { studentFinancialAccountId, academicYearId },
      transaction: tx
    })

    if (!ledger) {
      ledger = await StudentFeeLedger.create({
        studentFinancialAccountId,
        academicYearId,
        totalCharges,
        totalDiscount,
        totalLateFee,
        totalPaid,
        totalOutstanding,
        totalPrincipalDue,
        totalPrincipalPaid,
        totalPrincipalOutstanding,
        grandTotalOutstanding,
        status,
        lastPaymentDate
      }, { transaction: tx })
    } else {
      await ledger.update({
        totalCharges,
        totalDiscount,
        totalLateFee,
        totalPaid,
        totalOutstanding,
        totalPrincipalDue,
        totalPrincipalPaid,
        totalPrincipalOutstanding,
        grandTotalOutstanding,
        status,
        lastPaymentDate,
        cachedSummaryJson: {
          totalCharges: parseFloat(totalCharges),
          concessionAmount: parseFloat(totalDiscount),
          paidThisYear: parseFloat(totalPaid),
          totalOutstanding: parseFloat(totalOutstanding),
          totalPrincipalOutstanding: parseFloat(totalPrincipalOutstanding),
          lateFeeAmount: parseFloat(totalLateFee),
          outstandingLateFee: parseFloat(outstandingLateFee),
          grandTotalOutstanding: parseFloat(grandTotalOutstanding),
          lastCalculatedAt: new Date().toISOString()
        }
      }, { transaction: tx })
    }

    if (localTransaction) {
      await localTransaction.commit()
    }

    return ledger
  } catch (error) {
    if (localTransaction) {
      await localTransaction.rollback()
    }
    throw error
  }
}

/**
 * Rebuild the ledger from the scratch (underlying source tables).
 */
async function rebuild(studentFinancialAccountId, academicYearId, transaction = null) {
  return recalculateNow(studentFinancialAccountId, academicYearId, transaction)
}

/**
 * Refresh cache values.
 */
async function refresh(studentFinancialAccountId, academicYearId) {
  return recalculateNow(studentFinancialAccountId, academicYearId)
}

/**
 * Stub representing asynchronous background ledger recalculation queue.
 */
async function queueRecalculation(studentFinancialAccountId, academicYearId) {
  return recalculateNow(studentFinancialAccountId, academicYearId)
}

module.exports = {
  recalculateNow,
  rebuild,
  refresh,
  queueRecalculation
}
"""

with open('server/services/feeLedgerService.js', 'w') as f:
    f.write(new_content)

print("Updated feeLedgerService.js")
