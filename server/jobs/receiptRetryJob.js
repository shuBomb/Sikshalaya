const cron = require('node-cron')
const { Op } = require('sequelize')
const { Receipt } = require('../models')
const receiptService = require('../services/receiptService')

// Scheduled to run every 5 minutes: */5 * * * *
cron.schedule('*/5 * * * *', async () => {
  try {
    const now = new Date()
    // Fetch failed/pending receipts
    const failedReceipts = await Receipt.findAll({
      where: {
        status: { [Op.in]: ['FAILED', 'PENDING'] },
        nextRetryAt: { [Op.lte]: now }
      }
    })
    
    // Filter by retry limits
    const eligibleReceipts = failedReceipts.filter(r => r.retryCount < r.maxRetry)
    
    if (eligibleReceipts.length > 0) {
      console.log(`[Receipt-Retry] Found ${eligibleReceipts.length} receipts eligible for retry.`)
      for (const receipt of eligibleReceipts) {
        receiptService.generatePdfAsync(receipt.id).catch(err => {
          console.error(`[Receipt-Retry] Failed to retry PDF generation for receipt ${receipt.id}:`, err)
        })
      }
    }
  } catch (err) {
    console.error('[Receipt-Retry] Error running receipt PDF retry job:', err)
  }
})
