require('dotenv').config()
const { Sequelize } = require('sequelize')

const sequelize = new Sequelize(
  process.env.MYSQL_DATABASE || 'shikshalaya_dev',
  process.env.MYSQL_USER || 'root',
  process.env.MYSQL_PASSWORD || 'root',
  {
    host: process.env.MYSQL_HOST || 'localhost',
    port: process.env.MYSQL_PORT || 3306,
    dialect: 'mysql',
    logging: false
  }
)

async function run() {
  console.log('Connecting to local MySQL database...')
  await sequelize.authenticate()
  console.log('Connected!')

  // Query all duplicate indexes
  const query = `
    SELECT table_name, index_name 
    FROM information_schema.statistics 
    WHERE table_schema = '${process.env.MYSQL_DATABASE}' 
    AND index_name REGEXP '.*_[0-9]+$'
  `
  const [rows] = await sequelize.query(query)
  console.log(`Found ${rows.length} duplicate indexes to drop.`)

  for (const row of rows) {
    const tableName = row.TABLE_NAME || row.table_name
    const indexName = row.INDEX_NAME || row.index_name
    console.log(`Dropping index ${indexName} on table ${tableName}...`)
    try {
      await sequelize.query(`DROP INDEX \`${indexName}\` ON \`${tableName}\``)
    } catch (e) {
      console.error(`Failed to drop index ${indexName}:`, e.message)
    }
  }

  console.log('Index cleanup completed.')
}

run().then(() => {
  process.exit(0)
}).catch(err => {
  console.error('Index cleanup failed:', err)
  process.exit(1)
})
