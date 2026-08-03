import re

with open('server/services/parentFinanceService.js', 'r') as f:
    content = f.read()

# Replace the static summary block in getSummary
old_summary2 = """  const staticSummary = ledger && ledger.cachedSummaryJson ? ledger.cachedSummaryJson : {
    totalOutstanding: ledger ? parseFloat(ledger.totalOutstanding) : 0,
    paidThisYear: ledger ? parseFloat(ledger.totalPaid) : 0,
    concessionAmount: ledger ? parseFloat(ledger.totalDiscount) : 0,
    lateFeeAmount: ledger ? parseFloat(ledger.totalLateFee) : 0
  }

  return {
    totalOutstanding: staticSummary.totalOutstanding,
    overdueAmount,
    upcomingAmount,
    paidThisYear: staticSummary.paidThisYear,
    concessionAmount: staticSummary.concessionAmount,
    lateFeeAmount: staticSummary.lateFeeAmount
  }"""

new_summary2 = """  const staticSummary = ledger && ledger.cachedSummaryJson ? ledger.cachedSummaryJson : {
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
  }"""

if old_summary2 in content:
    content = content.replace(old_summary2, new_summary2)
    with open('server/services/parentFinanceService.js', 'w') as f:
        f.write(content)
    print("Updated parentFinanceService.js (getSummary)")
else:
    print("Could not find the summary block to replace in getSummary.")

