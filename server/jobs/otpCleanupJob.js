const cron = require('node-cron')
const { OtpVerification } = require('../models')
const { Op } = require('sequelize')

// Scheduled to run at minute 0 of every hour
cron.schedule('0 * * * *', async () => {
  try {
    const now = new Date()
    const deleted = await OtpVerification.destroy({
      where: {
        [Op.or]: [
          { expiresAt: { [Op.lt]: now } },
          { verified: true }
        ]
      }
    })
    if (deleted > 0) {
      console.log(`[OTP-Cleanup] Successfully deleted ${deleted} expired/verified records.`)
    }
  } catch (err) {
    console.error('[OTP-Cleanup] Error running cleanup job:', err)
  }
})
