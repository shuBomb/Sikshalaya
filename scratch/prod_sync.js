const dotenv = require('/var/www/shikshalaya-server/node_modules/dotenv');
dotenv.config({ path: '/var/www/shikshalaya-server/.env' });
const models = require('/var/www/shikshalaya-server/models/index.js');
const { sequelize } = require('/var/www/shikshalaya-server/config/db.js');

const feeModels = [
  'AcademicYear', 'FinancialSettings', 'FeeHead', 'FeeStructure', 'FeeStructureItem', 'LateFeeRule',
  'StudentFinancialAccount', 'FeeAssignment', 'StudentInstallmentSchedule', 'StudentFeeAssignmentHistory',
  'ReceiptSequence', 'FeeBackgroundJob',
  'StudentFeeLedger', 'FeePayment', 'FeePaymentAllocation', 'FeeConcession',
  'Receipt', 'ReceiptTemplate', 'ReceiptPrintHistory'
];

console.log('Starting targeted production sync...');

async function run() {
  for (const name of feeModels) {
    if (models[name]) {
      console.log(`Syncing ${name}...`);
      await models[name].sync({ alter: true });
    } else {
      console.warn(`Model ${name} not found!`);
    }
  }
  console.log('Production database targeted sync completed successfully!');
  process.exit(0);
}

run().catch(err => {
  console.error('Sync failed:', err);
  process.exit(1);
});
