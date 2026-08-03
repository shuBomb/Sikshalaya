import re

with open('server/services/parentFinanceService.js', 'r') as f:
    content = f.read()

# Replace the summary block in getDashboard
old_summary_block = """  const staticSummary = ledger && ledger.cachedSummaryJson ? ledger.cachedSummaryJson : {
    totalCharges: ledger ? parseFloat(ledger.totalCharges) : 0,
    concessionAmount: ledger ? parseFloat(ledger.totalDiscount) : 0,
    paidThisYear: ledger ? parseFloat(ledger.totalPaid) : 0,
    totalOutstanding: ledger ? parseFloat(ledger.totalOutstanding) : 0,
    lateFeeAmount: ledger ? parseFloat(ledger.totalLateFee) : 0
  }
  
  return {
    academicYearId,
    summary: {
      totalCharges: staticSummary.totalCharges,
      totalConcession: staticSummary.concessionAmount,
      totalPaid: staticSummary.paidThisYear,
      outstandingBalance: staticSummary.totalOutstanding,
      overdueAmount: overdueAmount,
      lateFeeAccrued: staticSummary.lateFeeAmount
    },"""

new_summary_block = """  const staticSummary = ledger && ledger.cachedSummaryJson ? ledger.cachedSummaryJson : {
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
    },"""

if old_summary_block in content:
    content = content.replace(old_summary_block, new_summary_block)
    with open('server/services/parentFinanceService.js', 'w') as f:
        f.write(content)
    print("Updated parentFinanceService.js")
else:
    print("Could not find the summary block to replace in getDashboard.")

