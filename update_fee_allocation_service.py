import re

with open('server/services/feeAllocationService.js', 'r') as f:
    content = f.read()

new_content = """const { StudentInstallmentSchedule, FeePayment, FeePaymentAllocation, FeeConcession } = require('../models')
const { Op } = require('sequelize')

/**
 * Preview how a payment amount will be allocated across the student's installments.
 * Priority: 1. Late Fee  2. Principal Amount
 */
async function previewAllocation(amount, studentFinancialAccountId, academicYearId) {
  if (amount <= 0) {
    throw new Error('Payment amount must be greater than zero')
  }

  // 1. Fetch schedules
  const schedules = await StudentInstallmentSchedule.findAll({
    where: { studentFinancialAccountId, academicYearId },
    order: [['dueDate', 'ASC'], ['sequence', 'ASC']]
  })

  if (!schedules.length) {
    return { allocations: [], remainingAmount: amount }
  }

  // 2. Fetch concessions to determine total discount
  const concessions = await FeeConcession.findAll({
    where: { studentFinancialAccountId, academicYearId }
  })
  const totalDiscount = concessions.reduce((sum, c) => sum + parseFloat(c.calculatedAmount || 0), 0)

  // Calculate total charges
  const totalCharges = schedules.reduce((sum, s) => sum + parseFloat(s.plannedAmount || 0), 0)

  // 3. Fetch all successful allocations for these installments
  const scheduleIds = schedules.map(s => s.id)
  const existingAllocations = await FeePaymentAllocation.findAll({
    where: { installmentScheduleId: { [Op.in]: scheduleIds } },
    include: [
      {
        model: FeePayment,
        as: 'payment',
        where: { status: 'SUCCESS' }
      }
    ]
  })

  // Map existing paid amounts (split by components)
  const paidPrincipalMap = {}
  const paidLateFeeMap = {}
  
  existingAllocations.forEach(alloc => {
    const id = alloc.installmentScheduleId
    const pComp = alloc.principalComponent !== undefined && alloc.principalComponent !== null ? parseFloat(alloc.principalComponent) : parseFloat(alloc.allocatedAmount || 0)
    const lComp = alloc.lateFeeComponent !== undefined && alloc.lateFeeComponent !== null ? parseFloat(alloc.lateFeeComponent) : 0
    
    paidPrincipalMap[id] = (paidPrincipalMap[id] || 0) + pComp
    paidLateFeeMap[id] = (paidLateFeeMap[id] || 0) + lComp
  })

  // 4. Run FIFO allocation preview
  let remainingPayment = parseFloat(amount)
  const preview = []
  let discountAcc = 0

  for (let i = 0; i < schedules.length; i++) {
    const s = schedules[i]
    const planned = parseFloat(s.plannedAmount || 0)

    // Proportional discount distribution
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
    const accruedLateFee = parseFloat(s.accruedLateFee || 0)
    
    const alreadyPaidPrincipal = paidPrincipalMap[s.id] || 0
    const alreadyPaidLateFee = paidLateFeeMap[s.id] || 0
    
    const remainingPrincipalToPay = Math.max(0, netPlanned - alreadyPaidPrincipal)
    const remainingLateFeeToPay = Math.max(0, accruedLateFee - alreadyPaidLateFee)

    if ((remainingPrincipalToPay > 0 || remainingLateFeeToPay > 0) && remainingPayment > 0) {
      let lateFeeAllocated = 0
      let principalAllocated = 0
      
      // PRIORITY 1: Late Fee
      if (remainingLateFeeToPay > 0 && remainingPayment > 0) {
        lateFeeAllocated = Math.min(remainingPayment, remainingLateFeeToPay)
        remainingPayment -= lateFeeAllocated
      }
      
      // PRIORITY 2: Principal
      if (remainingPrincipalToPay > 0 && remainingPayment > 0) {
        principalAllocated = Math.min(remainingPayment, remainingPrincipalToPay)
        remainingPayment -= principalAllocated
      }
      
      const totalAllocated = lateFeeAllocated + principalAllocated
      
      if (totalAllocated > 0) {
        preview.push({
          installmentScheduleId: s.id,
          installmentName: s.installmentName,
          feeHeadName: s.feeHeadName,
          dueDate: s.dueDate,
          plannedAmount: planned,
          discountAmount: discount,
          netPlannedAmount: netPlanned,
          accruedLateFee: accruedLateFee,
          alreadyPaidPrincipal: alreadyPaidPrincipal,
          alreadyPaidLateFee: alreadyPaidLateFee,
          allocatedAmount: Number(totalAllocated.toFixed(2)),
          principalComponent: Number(principalAllocated.toFixed(2)),
          lateFeeComponent: Number(lateFeeAllocated.toFixed(2))
        })
      }
    }
  }

  return {
    allocations: preview,
    remainingAmount: Number(remainingPayment.toFixed(2))
  }
}

/**
 * Perform actual database writes for payment allocations inside a transaction.
 */
async function allocatePayment(paymentId, amount, studentFinancialAccountId, academicYearId, transaction) {
  const { allocations, remainingAmount } = await previewAllocation(amount, studentFinancialAccountId, academicYearId)

  // Write allocations
  const createdAllocations = []
  for (const alloc of allocations) {
    const created = await FeePaymentAllocation.create({
      paymentId,
      installmentScheduleId: alloc.installmentScheduleId,
      allocatedAmount: alloc.allocatedAmount,
      principalComponent: alloc.principalComponent,
      lateFeeComponent: alloc.lateFeeComponent
    }, { transaction })
    createdAllocations.push(created)
  }

  return {
    allocations: createdAllocations,
    remainingAmount
  }
}

module.exports = {
  previewAllocation,
  allocatePayment
}
"""

with open('server/services/feeAllocationService.js', 'w') as f:
    f.write(new_content)

print("Updated feeAllocationService.js")
