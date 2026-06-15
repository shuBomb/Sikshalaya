const { User } = require('../models')
const { sequelize } = require('../config/db')

async function runAudit() {
  console.log('--- STARTING DUPLICATE PARENT PHONE AUDIT ---')
  try {
    const duplicates = await User.findAll({
      attributes: ['phone', [sequelize.fn('count', sequelize.col('id')), 'count']],
      where: { role: 'parent' },
      group: ['phone'],
      having: sequelize.literal('count > 1')
    })

    if (duplicates.length === 0) {
      console.log('SUCCESS: Zero duplicate parent phone records detected.')
      process.exit(0)
    } else {
      console.error('WARNING: Duplicate parent phone records found!')
      console.error(JSON.stringify(duplicates, null, 2))
      process.exit(1)
    }
  } catch (err) {
    console.error('Audit failed:', err)
    process.exit(1)
  }
}

runAudit()
