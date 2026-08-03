const { sequelize } = require('../config/db')

async function runConstraintAudit() {
  console.log('============================================================')
  console.log('         ACTUAL DATABASE CONSTRAINT AUDIT REPORT            ')
  console.log('============================================================\n')

  try {
    const dialect = sequelize.getDialect()
    console.log(`Dialect detected: ${dialect}`)

    if (dialect === 'sqlite') {
      console.log('Auditing SQLite foreign key constraints via PRAGMA...\n')
      
      // Get all tables
      const tablesResult = await sequelize.query(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';",
        { type: sequelize.QueryTypes.SELECT }
      )
      
      for (const t of tablesResult) {
        const tableName = t.name
        const fks = await sequelize.query(
          `PRAGMA foreign_key_list(${tableName});`,
          { type: sequelize.QueryTypes.SELECT }
        )
        if (fks.length > 0) {
          console.log(`Table: ${tableName}`)
          fks.forEach(fk => {
            console.log(`  -> Column: ${fk.from} REFERENCES ${fk.table}(${fk.to}) ON DELETE: ${fk.on_delete}`)
          })
          console.log('')
        }
      }
    } else if (dialect === 'mysql') {
      const dbName = sequelize.options.database || process.env.MYSQL_DATABASE || 'shikshalaya_dev'
      console.log(`Auditing MySQL database: ${dbName}...\n`)

      const query = `
        SELECT 
          k.TABLE_NAME as tableName,
          k.COLUMN_NAME as columnName,
          k.CONSTRAINT_NAME as constraintName,
          k.REFERENCED_TABLE_NAME as referencedTableName,
          k.REFERENCED_COLUMN_NAME as referencedColumnName,
          r.DELETE_RULE as onDeleteRule
        FROM 
          information_schema.KEY_COLUMN_USAGE k
        JOIN 
          information_schema.REFERENTIAL_CONSTRAINTS r
        ON 
          k.CONSTRAINT_NAME = r.CONSTRAINT_NAME
          AND k.CONSTRAINT_SCHEMA = r.CONSTRAINT_SCHEMA
        WHERE 
          k.CONSTRAINT_SCHEMA = ?
        ORDER BY 
          k.TABLE_NAME, k.COLUMN_NAME;
      `

      const constraints = await sequelize.query(query, {
        replacements: [dbName],
        type: sequelize.QueryTypes.SELECT
      })

      console.log(`Found ${constraints.length} Foreign Key Constraints:\n`)
      
      const tableGroups = {}
      for (const c of constraints) {
        if (!tableGroups[c.tableName]) {
          tableGroups[c.tableName] = []
        }
        tableGroups[c.tableName].push(c)
      }

      for (const [table, list] of Object.entries(tableGroups)) {
        console.log(`Table: ${table}`)
        list.forEach(c => {
          console.log(`  -> Column: ${c.columnName} REFERENCES ${c.referencedTableName}(${c.referencedColumnName}) ON DELETE: ${c.onDeleteRule}`)
        })
        console.log('')
      }
    } else {
      console.log(`Unsupported dialect: ${dialect}`)
    }

    process.exit(0)
  } catch (err) {
    console.error('Constraint audit failed:', err)
    process.exit(1)
  }
}

runConstraintAudit()
