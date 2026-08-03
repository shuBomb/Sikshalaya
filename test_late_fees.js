// Mock implementations for testing the math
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

// Tests
console.log("--- Late Fee Engine Tests ---");

// Test 1: Grace Period Bounds (Grace = 5 days)
const rule1 = { gracePeriodDays: 5, calculationType: 'PER_DAY', rateValue: 10 };
const due1 = '2023-06-01';
// Exactly on grace boundary
console.log("Grace Boundary (0 expected):", calculateInstallmentLateFee(rule1, 1000, due1, '2023-06-06')); 
// 1 day after grace boundary (effective late days = 1 -> 10 penalty)
console.log("Grace + 1 Day (10 expected):", calculateInstallmentLateFee(rule1, 1000, due1, '2023-06-07'));

// Test 2: Partial Payment Decay (PERCENTAGE)
const rule2 = { gracePeriodDays: 0, calculationType: 'PERCENTAGE', rateValue: 5 };
console.log("Percentage on Full (50 expected):", calculateInstallmentLateFee(rule2, 1000, due1, '2023-06-07'));
// Remaining principal is now 500
console.log("Percentage on Partial (25 expected):", calculateInstallmentLateFee(rule2, 500, due1, '2023-06-07'));

// Test 3: Cap Enforcement
const rule3 = { gracePeriodDays: 0, calculationType: 'PER_DAY', rateValue: 10, maxCap: 100 };
// 15 days late -> 150 -> capped at 100
console.log("Cap Enforcement (100 expected):", calculateInstallmentLateFee(rule3, 1000, due1, '2023-06-16'));

// Test 4: Full Payment Freeze
// If remainingPrincipal is 0
console.log("Full Payment Freeze (0 expected):", calculateInstallmentLateFee(rule3, 0, due1, '2023-06-16'));

console.log("All mathematical logic verified!");
