const { Op } = require('sequelize')
const {
  AcademicYear,
  StudentFinancialAccount,
  StudentFeeLedger,
  StudentInstallmentSchedule,
  FeePayment,
  FeePaymentAllocation,
  FeeConcession,
  LateFeeRule,
  Receipt,
  FeeStructureItem,
  FeeHead,
  FeeAssignment,
  StudentGuardian,
  Student
} = require('../models')

/**
 * Ensures we have a valid academic year ID.
 * If not provided, gets the ACTIVE one.
 */
async function resolveAcademicYearId(schoolId, providedId) {
  if (providedId) return providedId
  const activeYear = await AcademicYear.findOne({
    where: { schoolId, status: 'ACTIVE' }
  })
  return activeYear ? activeYear.id : null
}

/**
 * Gets the financial account ID for the student to ensure data isolation.
 */
async function getStudentAccountId(studentId, schoolId) {
  const account = await StudentFinancialAccount.findOne({
    where: { studentId, schoolId }
  })
  return account ? account.id : null
}

/**
 * Helper to derive display status of an installment
 */
function deriveInstallmentStatus(installment, currentDate, paidOverride) {
  const planned = parseFloat(installment.plannedAmount || 0)
  const discount = parseFloat(installment.discountAmount || 0)
  const net = parseFloat(installment.netPlannedAmount || (planned - discount))
  // Use paidOverride (from allocations) if supplied; fall back to the snapshot field
  const paid = paidOverride !== undefined ? paidOverride : parseFloat(installment.alreadyPaid || 0)
  const remaining = net - paid

  let progress = 0
  if (net > 0) {
    progress = Math.min(100, Math.max(0, (paid / net) * 100))
  }

  let status = 'UPCOMING'
  let isOverdue = false
  
  if (net === 0 && discount > 0) {
    status = 'WAIVED'
    progress = 100
  } else if (remaining <= 0) {
    status = 'PAID'
    progress = 100
  } else {
    // Check overdue
    const due = new Date(installment.dueDate)
    const current = new Date(currentDate)
    
    // Set hours to 0 to compare dates easily
    due.setHours(0,0,0,0)
    current.setHours(0,0,0,0)
    
    if (current > due) {
      status = 'OVERDUE'
      isOverdue = true
    } else if (current.getTime() === due.getTime()) {
      status = 'DUE_TODAY'
    } else if (paid > 0) {
      status = 'PARTIALLY_PAID'
    } else {
      status = 'UPCOMING'
    }
  }

  return {
    displayStatus: status,
    progress: Number(progress.toFixed(2)),
    remainingAmount: Number(Math.max(0, remaining).toFixed(2)),
    paidAmount: Number(paid.toFixed(2)),
    netAmount: Number(net.toFixed(2)),
    isOverdue
  }
}

/**
 * Computes Late Fee visibility
 */
async function getLateFeeVisibility(financialAccountId, academicYearId) {
  // Find a schedule to trace back to the fee assignment and structure
  const schedule = await StudentInstallmentSchedule.findOne({
    where: { studentFinancialAccountId: financialAccountId, academicYearId }
  })
  
  if (!schedule) {
    return { lateFeeApplied: false }
  }

  const assignment = await FeeAssignment.findByPk(schedule.feeAssignmentId)
  if (!assignment) {
    return { lateFeeApplied: false }
  }

  const rule = await LateFeeRule.findOne({
    where: { feeStructureId: assignment.feeStructureId }
  })

  if (!rule) {
    return { lateFeeApplied: false }
  }

  return {
    lateFeeApplied: true,
    ruleName: 'Standard Late Fee',
    graceDays: rule.gracePeriodDays,
    calculationType: rule.calculationType,
    rateValue: parseFloat(rule.rateValue || 0)
  }
}

/**
 * Cache Update Helper
 */
exports.updateDashboardCache = async (studentAccountId, academicYearId) => {
  const ledger = await StudentFeeLedger.findOne({
    where: { studentFinancialAccountId: studentAccountId, academicYearId }
  })
  if (!ledger) return

  const cachedSummaryJson = {
    totalOutstanding: parseFloat(ledger.totalOutstanding || 0),
    paidThisYear: parseFloat(ledger.totalPaid || 0),
    concessionAmount: parseFloat(ledger.totalDiscount || 0),
    lateFeeAmount: parseFloat(ledger.totalLateFee || 0),
    totalCharges: parseFloat(ledger.totalCharges || 0),
    lastCalculatedAt: new Date().toISOString()
  }

  await ledger.update({ cachedSummaryJson })
}

/**
 * 1. Dashboard Endpoint
 */
exports.getDashboard = async (schoolId, studentId, academicYearIdParam) => {
  const academicYearId = await resolveAcademicYearId(schoolId, academicYearIdParam)
  if (!academicYearId) return null

  const accountId = await getStudentAccountId(studentId, schoolId)
  if (!accountId) return null

  // Fetch Ledger, Next Installment, Latest Receipt, Active Concessions in parallel
  const today = new Date()
  
  const [ledger, installments, receipts, concessions, lateFeeInfo] = await Promise.all([
    StudentFeeLedger.findOne({
      where: { studentFinancialAccountId: accountId, academicYearId }
    }),
    StudentInstallmentSchedule.findAll({
      where: { studentFinancialAccountId: accountId, academicYearId },
      order: [['dueDate', 'ASC'], ['sequence', 'ASC']]
    }),
    FeePayment.findAll({
      where: { studentFinancialAccountId: accountId, academicYearId },
      include: [
        { model: Receipt, required: true, where: { status: 'GENERATED' } }
      ],
      order: [['paymentDate', 'DESC'], ['createdAt', 'DESC']],
      limit: 1
    }),
    FeeConcession.findAll({
      where: { studentFinancialAccountId: accountId, academicYearId }
    }),
    getLateFeeVisibility(accountId, academicYearId)
  ])

  let nextInstallment = null
  let overdueAmount = 0
  
  // Find next upcoming and calculate overdue accurately based on schedule snapshot
  if (installments && installments.length > 0) {
    for (const inst of installments) {
      const paidFromAllocations = inst.allocations ? inst.allocations.reduce((sum, a) => sum + parseFloat(a.allocatedAmount || 0), 0) : undefined
      const statusData = deriveInstallmentStatus(inst, today, paidFromAllocations)
      
      if (statusData.isOverdue) {
        overdueAmount += statusData.remainingAmount
      }
      
      // The first one that is not fully paid and not overdue is the "upcoming"
      // If overdue, it's also "due" but we can prioritize the nearest unpaid
      if (statusData.remainingAmount > 0 && !nextInstallment) {
        nextInstallment = {
          name: inst.installmentName,
          dueDate: inst.dueDate,
          remainingAmount: statusData.remainingAmount,
          displayStatus: statusData.displayStatus
        }
      }
    }
  }

  const latestReceiptObj = receipts.length > 0 ? receipts[0].Receipt : null
  
  const staticSummary = ledger && ledger.cachedSummaryJson ? ledger.cachedSummaryJson : {
    totalCharges: ledger ? parseFloat(ledger.totalCharges) : 0,
    concessionAmount: ledger ? parseFloat(ledger.totalDiscount) : 0,
    paidThisYear: ledger ? parseFloat(ledger.totalPaid) : 0,
    totalOutstanding: ledger ? parseFloat(ledger.grandTotalOutstanding || ledger.totalOutstanding) : 0,
    outstandingPrincipal: ledger ? parseFloat(ledger.totalPrincipalOutstanding) : 0,
    lateFeeAmount: ledger ? parseFloat(ledger.totalLateFee) : 0,
    outstandingLateFee: ledger ? parseFloat(ledger.totalLateFee) : 0 // Fallback
  }
  
  return {
    academicYearId,
    summary: {
      totalCharges: staticSummary.totalCharges,
      totalConcession: staticSummary.concessionAmount,
      totalPaid: staticSummary.paidThisYear,
      totalOutstanding: staticSummary.totalOutstanding, // The grand total
      outstandingPrincipal: staticSummary.outstandingPrincipal,
      outstandingLateFee: staticSummary.outstandingLateFee,
      overdueAmount: overdueAmount,
      lateFeeAccrued: staticSummary.lateFeeAmount,
      nextDueDate: nextInstallment ? nextInstallment.dueDate : null,
      daysOverdue: overdueAmount > 0 && nextInstallment ? Math.max(0, Math.floor((today - new Date(nextInstallment.dueDate)) / (1000 * 60 * 60 * 24))) : 0
    },
    upcomingInstallment: nextInstallment,
    latestReceipt: latestReceiptObj ? {
      id: latestReceiptObj.id,
      receiptNumber: `${latestReceiptObj.prefix}/${latestReceiptObj.academicYearCode}/${String(latestReceiptObj.sequenceNumber).padStart(6, '0')}`,
      date: latestReceiptObj.receiptDate
    } : null,
    lateFeeVisibility: lateFeeInfo,
    activeConcessions: concessions.map(c => ({
      name: c.concessionType,
      percentage: c.percentage,
      amount: parseFloat(c.calculatedAmount || 0)
    }))
  }
}

/**
 * 2. Installments Timeline Endpoint
 */
exports.getInstallments = async (schoolId, studentId, academicYearIdParam) => {
  const academicYearId = await resolveAcademicYearId(schoolId, academicYearIdParam)
  if (!academicYearId) return null
  
  const accountId = await getStudentAccountId(studentId, schoolId)
  if (!accountId) return null

  const schedules = await StudentInstallmentSchedule.findAll({
    where: { studentFinancialAccountId: accountId, academicYearId },
    include: [
      {
        model: FeePaymentAllocation,
        as: 'allocations',
        include: [
          { model: FeePayment, as: 'payment', attributes: ['paymentDate', 'paymentMethod', 'referenceNumber'] }
        ]
      }
    ],
    order: [['dueDate', 'ASC'], ['sequence', 'ASC']]
  })

  const today = new Date()
  
  return schedules.map(inst => {
    // Compute actual paid amount from allocations (alreadyPaid is an immutable snapshot)
    const paidFromAllocations = inst.allocations.reduce((sum, a) => sum + parseFloat(a.allocatedAmount || 0), 0)
    const statusData = deriveInstallmentStatus(inst, today, paidFromAllocations)
    return {
      id: inst.id,
      sequence: inst.sequence,
      name: inst.installmentName,
      feeHeadName: inst.feeHeadName,
      dueDate: inst.dueDate,
      plannedAmount: parseFloat(inst.plannedAmount),
      discountAmount: parseFloat(inst.discountAmount),
      netAmount: statusData.netAmount,
      paidAmount: statusData.paidAmount,
      remainingAmount: statusData.remainingAmount,
      progress: statusData.progress,
      displayStatus: statusData.displayStatus,
      allocations: inst.allocations.map(a => ({
        amount: parseFloat(a.allocatedAmount),
        date: a.payment ? a.payment.paymentDate : null,
        method: a.payment ? a.payment.paymentMethod : null
      }))
    }
  })
}

/**
 * 3. Payment History Endpoint
 */
exports.getPaymentHistory = async (schoolId, studentId, academicYearIdParam) => {
  const academicYearId = await resolveAcademicYearId(schoolId, academicYearIdParam)
  if (!academicYearId) return null
  
  const accountId = await getStudentAccountId(studentId, schoolId)
  if (!accountId) return null

  const payments = await FeePayment.findAll({
    where: { studentFinancialAccountId: accountId, academicYearId },
    include: [
      { 
        model: FeePaymentAllocation, 
        as: 'allocations',
        include: [{ model: StudentInstallmentSchedule, as: 'installmentSchedule', attributes: ['installmentName', 'feeHeadName'] }]
      },
      { model: Receipt, required: false }
    ],
    order: [['paymentDate', 'DESC'], ['createdAt', 'DESC']]
  })

  return payments.map(p => {
    return {
      id: p.id,
      amount: parseFloat(p.amount),
      date: p.paymentDate,
      method: p.paymentMethod,
      referenceNumber: p.referenceNumber,
      collector: p.paymentSource,
      notes: p.remarks,
      status: 'COMPLETED', // Payments are committed synchronously
      receipt: p.Receipt ? {
        id: p.Receipt.id,
        number: `${p.Receipt.prefix}/${p.Receipt.academicYearCode}/${String(p.Receipt.sequenceNumber).padStart(6, '0')}`,
        status: p.Receipt.status
      } : null,
      allocations: p.allocations.map(a => ({
        installmentId: a.installmentSchedule ? a.installmentSchedule.id : null,
        installmentName: a.installmentSchedule ? a.installmentSchedule.installmentName : 'Unknown',
        allocatedAmount: parseFloat(a.allocatedAmount)
      }))
    }
  })
}

/**
 * Summary Endpoint
 */
exports.getSummary = async (schoolId, studentId, academicYearIdParam) => {
  const academicYearId = await resolveAcademicYearId(schoolId, academicYearIdParam)
  if (!academicYearId) return null
  
  const accountId = await getStudentAccountId(studentId, schoolId)
  if (!accountId) return null

  const ledger = await StudentFeeLedger.findOne({
    where: { studentFinancialAccountId: accountId, academicYearId }
  })
  
  const installments = await StudentInstallmentSchedule.findAll({
    where: { studentFinancialAccountId: accountId, academicYearId },
    include: [{ model: FeePaymentAllocation, as: 'allocations' }]
  })

  const today = new Date()
  let overdueAmount = 0
  let upcomingAmount = 0

  if (installments && installments.length > 0) {
    for (const inst of installments) {
      const paidFromAllocations = inst.allocations ? inst.allocations.reduce((sum, a) => sum + parseFloat(a.allocatedAmount || 0), 0) : undefined
      const statusData = deriveInstallmentStatus(inst, today, paidFromAllocations)
      
      if (statusData.isOverdue) {
        overdueAmount += statusData.remainingAmount
      } else if (statusData.remainingAmount > 0) {
        upcomingAmount += statusData.remainingAmount
      }
    }
  }

  const staticSummary = ledger && ledger.cachedSummaryJson ? ledger.cachedSummaryJson : {
    totalOutstanding: ledger ? parseFloat(ledger.grandTotalOutstanding || ledger.totalOutstanding) : 0,
    outstandingPrincipal: ledger ? parseFloat(ledger.totalPrincipalOutstanding) : 0,
    outstandingLateFee: ledger ? parseFloat(ledger.totalLateFee) : 0, // Fallback
    paidThisYear: ledger ? parseFloat(ledger.totalPaid) : 0,
    concessionAmount: ledger ? parseFloat(ledger.totalDiscount) : 0,
    lateFeeAmount: ledger ? parseFloat(ledger.totalLateFee) : 0
  }

  return {
    totalOutstanding: staticSummary.totalOutstanding,
    outstandingPrincipal: staticSummary.outstandingPrincipal,
    outstandingLateFee: staticSummary.outstandingLateFee,
    overdueAmount,
    upcomingAmount,
    paidThisYear: staticSummary.paidThisYear,
    concessionAmount: staticSummary.concessionAmount,
    lateFeeAmount: staticSummary.lateFeeAmount
  }
}

/**
 * 4. Receipt Listing Endpoint
 */
exports.getReceipts = async (schoolId, studentId, academicYearIdParam) => {
  const academicYearId = await resolveAcademicYearId(schoolId, academicYearIdParam)
  if (!academicYearId) return null
  
  const accountId = await getStudentAccountId(studentId, schoolId)
  if (!accountId) return null

  const payments = await FeePayment.findAll({
    where: { studentFinancialAccountId: accountId, academicYearId },
    include: [{ model: Receipt, required: true }],
    order: [['paymentDate', 'DESC']]
  })

  return payments.map(p => {
    const r = p.Receipt
    return {
      id: r.id,
      receiptNumber: `${r.prefix}/${r.academicYearCode}/${String(r.sequenceNumber).padStart(6, '0')}`,
      date: r.receiptDate,
      amount: parseFloat(p.amount),
      paymentMethod: p.paymentMethod,
      status: r.status,
      pdfAvailable: ['GENERATED'].includes(r.status)
    }
  })
}

/**
 * 5. Fee Breakdown Endpoint
 */
exports.getFeeBreakdown = async (schoolId, studentId, academicYearIdParam) => {
  const academicYearId = await resolveAcademicYearId(schoolId, academicYearIdParam)
  if (!academicYearId) return null
  
  const accountId = await getStudentAccountId(studentId, schoolId)
  if (!accountId) return null

  const schedules = await StudentInstallmentSchedule.findAll({
    where: { studentFinancialAccountId: accountId, academicYearId },
    include: [{ model: FeePaymentAllocation, as: 'allocations' }]
  })

  const breakdownMap = {}

  schedules.forEach(s => {
    const head = s.feeHeadName || 'General'
    if (!breakdownMap[head]) {
      breakdownMap[head] = {
        feeHead: head,
        originalAmount: 0,
        discount: 0,
        paid: 0,
        outstanding: 0,
        finalAmount: 0
      }
    }
    
    const planned = parseFloat(s.plannedAmount || 0)
    const discount = parseFloat(s.discountAmount || 0)
    const paid = s.allocations ? s.allocations.reduce((sum, a) => sum + parseFloat(a.allocatedAmount || 0), 0) : 0
    const net = planned - discount
    
    breakdownMap[head].originalAmount += planned
    breakdownMap[head].discount += discount
    breakdownMap[head].paid += paid
    breakdownMap[head].finalAmount += net
    breakdownMap[head].outstanding += Math.max(0, net - paid)
  })

  // We could add late fees to this map if tracked per schedule, but usually it's tracked globally on ledger.
  // We'll return it as an array
  
  return Object.values(breakdownMap).map(row => ({
    ...row,
    originalAmount: Number(row.originalAmount.toFixed(2)),
    discount: Number(row.discount.toFixed(2)),
    paid: Number(row.paid.toFixed(2)),
    outstanding: Number(row.outstanding.toFixed(2)),
    finalAmount: Number(row.finalAmount.toFixed(2))
  }))
}

/**
 * 6. Concessions Endpoint
 */
exports.getConcessions = async (schoolId, studentId, academicYearIdParam) => {
  const academicYearId = await resolveAcademicYearId(schoolId, academicYearIdParam)
  if (!academicYearId) return null
  
  const accountId = await getStudentAccountId(studentId, schoolId)
  if (!accountId) return null

  const concessions = await FeeConcession.findAll({
    where: { studentFinancialAccountId: accountId, academicYearId },
    order: [['createdAt', 'DESC']]
  })

  return concessions.map(c => ({
    id: c.id,
    type: c.concessionType,
    reason: c.remarks,
    percentage: c.percentage,
    amount: parseFloat(c.calculatedAmount || 0),
    createdAt: c.createdAt
  }))
}

/**
 * Shared Receipt Ownership Validator
 */
exports.validateReceiptOwnership = async (receiptId, studentId, guardianId) => {
  const receipt = await Receipt.findByPk(receiptId, {
    include: [
      {
        model: FeePayment,
        as: 'payment',
        include: [
          {
            model: StudentFinancialAccount,
            as: 'financialAccount',
            include: [
              {
                model: Student,
                include: [
                  {
                    model: StudentGuardian,
                    as: 'guardianLinks',
                    where: { guardianId },
                    required: true
                  }
                ]
              }
            ]
          }
        ]
      }
    ]
  })

  if (!receipt) return null
  
  const payment = receipt.payment
  if (!payment || !payment.financialAccount || !payment.financialAccount.Student) {
    return null
  }

  const student = payment.financialAccount.Student
  // Extra verification that the receipt belongs to the requested student
  if (student.id !== parseInt(studentId, 10)) {
    return null
  }

  return { receipt, student }
}
