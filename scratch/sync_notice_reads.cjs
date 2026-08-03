require('dotenv').config();
const { sequelize } = require('./config/db');
const { UserNoticeRead } = require('./models');

async function run() {
  try {
    await UserNoticeRead.sync({ alter: true });
    console.log('✅ UserNoticeRead table synced successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Sync failed:', err);
    process.exit(1);
  }
}

run();
