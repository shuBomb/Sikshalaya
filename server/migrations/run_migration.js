const path = require('path')
require('dotenv').config({ path: path.join(__dirname, '../.env') })
const { sequelize } = require('../config/db')
const fs = require('fs')

async function run() {
  const isRollback = process.argv.includes('--rollback')
  const sprintArg = process.argv.find(arg => arg.startsWith('--sprint='))
  const sprint = sprintArg ? sprintArg.split('=')[1] : '6'
  const filename = isRollback ? `sprint${sprint}_down.sql` : `sprint${sprint}_up.sql`
  const sqlPath = path.join(__dirname, filename)
  
  if (!fs.existsSync(sqlPath)) {
    console.error(`❌ Migration file not found: ${sqlPath}`)
    process.exit(1)
  }

  const sql = fs.readFileSync(sqlPath, 'utf8')
  
  // Split sql by semicolon to run statements sequentially
  const statements = sql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0)
    
  console.log(`Executing ${isRollback ? 'Rollback' : 'Up'} Migration: ${filename}`)
  console.log(`Running ${statements.length} DDL statements...`)
  
  try {
    for (const statement of statements) {
      console.log(`Executing: ${statement.substring(0, 80)}...`)
      await sequelize.query(statement)
    }
    console.log(`✅ Migration ${isRollback ? 'rolled back' : 'applied'} successfully!`)
    process.exit(0)
  } catch (error) {
    console.error('❌ Migration failed:', error.message)
    process.exit(1)
  }
}

run()
