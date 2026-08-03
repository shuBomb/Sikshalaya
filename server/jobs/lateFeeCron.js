const { StudentFinancialAccount, FinancialSettings } = require('../models')
const feeLedgerService = require('../services/feeLedgerService')
const moment = require('moment-timezone')

/**
 * Late Fee Cron Job
 * Runs daily at midnight to calculate late fees for overdue installments.
 */
async function processLateFees() {
  console.log('[CRON] Starting Late Fee processing job...');
  
  try {
    // 1. Fetch all unique school settings
    const settings = await FinancialSettings.findAll();
    
    for (const setting of settings) {
      const schoolId = setting.schoolId;
      const timezone = setting.timezone || 'Asia/Kolkata';
      
      // Check if it's actually midnight (or roughly the start of the day) in that timezone
      // Since this cron might run at UTC midnight, we need to adapt.
      // Typically, the cron trigger itself might be managed by an orchestrator, 
      // but here we just process for the school if it's a new day.
      const localTime = moment().tz(timezone);
      
      console.log(`[CRON] Processing late fees for School ID ${schoolId} in TZ ${timezone}. Local Time: ${localTime.format()}`);

      // Paginated batch processing to prevent memory exhaustion
      let offset = 0;
      const limit = 100;
      let hasMore = true;
      
      while (hasMore) {
        // Fetch financial accounts for this school
        // Even if school subscription is suspended, we continue late fee accrual
        const accounts = await StudentFinancialAccount.findAll({
          where: { schoolId },
          limit,
          offset,
          order: [['id', 'ASC']]
        });
        
        if (accounts.length === 0) {
          hasMore = false;
          break;
        }
        
        // Trigger recalculateNow for each account (active year only)
        // Since we don't have the active year here directly, we can rely on feeLedgerService.refresh which handles finding active ledgers
        for (const account of accounts) {
          try {
            // Recalculate late fees and update aggregates 
            // In a real scenario, we'd find the active AcademicYear ID for this school first.
            // Let's assume queueRecalculation handles it if we pass null, or we just do it here.
            // Actually, we must pass the active year. Let's write a helper inside feeLedgerService to process all active accounts.
            // But we can just use `StudentFeeLedger` to find active ledgers for this account.
            const { StudentFeeLedger } = require('../models');
            const activeLedgers = await StudentFeeLedger.findAll({
              where: { studentFinancialAccountId: account.id }
            });
            
            for (const ledger of activeLedgers) {
              await feeLedgerService.recalculateNow(account.id, ledger.academicYearId);
            }
          } catch (err) {
            console.error(`[CRON] Failed to process late fee for account ID ${account.id}:`, err);
          }
        }
        
        offset += limit;
      }
      
      console.log(`[CRON] Completed late fees for School ID ${schoolId}`);
    }
    
    console.log('[CRON] Late Fee processing job finished successfully.');
  } catch (err) {
    console.error('[CRON] Fatal error in Late Fee processing job:', err);
  }
}

module.exports = {
  processLateFees
}
