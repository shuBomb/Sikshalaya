const dotenv = require('/var/www/shikshalaya-server/node_modules/dotenv');
dotenv.config({ path: '/var/www/shikshalaya-server/.env' });
const { sequelize } = require('./config/db')
async function main() {
  const [results] = await sequelize.query("DESCRIBE users")
  console.log("=== COLUMNS IN USERS TABLE ===")
  console.log(results.map(r => r.Field))
}
main().catch(console.error)
