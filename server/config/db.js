const { Sequelize } = require('sequelize')
const path = require('path')

if (process.env.NODE_ENV === 'production') {
  const requiredEnv = ['JWT_SECRET', 'MYSQL_HOST', 'MYSQL_DATABASE', 'MYSQL_USER', 'MYSQL_PASSWORD']
  const missing = requiredEnv.filter(key => !process.env[key])
  if (missing.length > 0) {
    console.error(`❌ FATAL STARTUP ERROR: Missing production environment variables: ${missing.join(', ')}`)
    process.exit(1)
  }
}

const useSQLite = process.env.DB_DIALECT === 'sqlite' || !process.env.MYSQL_HOST

let sequelize

if (useSQLite) {
  const dbPath = path.join(__dirname, '..', 'dev.sqlite')
  sequelize = new Sequelize({
    dialect: 'sqlite',
    storage: dbPath,
    logging: false,
  })
} else {
  sequelize = new Sequelize(
    process.env.MYSQL_DATABASE || 'shikshalaya',
    process.env.MYSQL_USER || 'root',
    process.env.MYSQL_PASSWORD || '',
    {
      host: process.env.MYSQL_HOST || 'localhost',
      port: process.env.MYSQL_PORT || 3306,
      dialect: 'mysql',
      logging: false,
      pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
      dialectOptions: process.env.MYSQL_SSL === 'true'
        ? { ssl: { rejectUnauthorized: false } }
        : {},
    }
  )
}

const connectDB = async () => {
  try {
    await sequelize.authenticate()

    // Pre-sync Migration: Migrate isActive to status and drop physical isActive column
    try {
      const queryInterface = sequelize.getQueryInterface()
      const tables = await queryInterface.showAllTables()
      const hasUsersTable = tables
        .map(t => typeof t === 'string' ? t : t.tableName)
        .some(name => name.toLowerCase() === 'users')

      if (hasUsersTable) {
        const tableInfo = await queryInterface.describeTable('users')

        // 1. Manually add status column if it does not exist yet (before Sequelize syncs models)
        if (!tableInfo.status) {
          console.log('🔄 Adding status column manually to users table...')
          if (useSQLite) {
            await sequelize.query("ALTER TABLE users ADD COLUMN status TEXT DEFAULT 'ACTIVE'")
          } else {
            await sequelize.query("ALTER TABLE users ADD COLUMN status ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED') NOT NULL DEFAULT 'ACTIVE'")
          }
        }

        // 1.1 Add archivedAt, archivedBy, restoredAt, restoredBy columns manually for production bypass sync compatibility
        if (!tableInfo.archivedAt) {
          console.log('🔄 Adding archivedAt column manually to users table...')
          await sequelize.query("ALTER TABLE users ADD COLUMN archivedAt DATETIME NULL")
        }
        if (!tableInfo.archivedBy) {
          console.log('🔄 Adding archivedBy column manually to users table...')
          await sequelize.query("ALTER TABLE users ADD COLUMN archivedBy INTEGER NULL")
        }
        if (!tableInfo.restoredAt) {
          console.log('🔄 Adding restoredAt column manually to users table...')
          await sequelize.query("ALTER TABLE users ADD COLUMN restoredAt DATETIME NULL")
        }
        if (!tableInfo.restoredBy) {
          console.log('🔄 Adding restoredBy column manually to users table...')
          await sequelize.query("ALTER TABLE users ADD COLUMN restoredBy INTEGER NULL")
        }

        
        const feeLedgerInfo = await queryInterface.describeTable('student_fee_ledgers').catch(() => null);
        if (feeLedgerInfo) {
          if (!feeLedgerInfo.totalPrincipalDue) await sequelize.query("ALTER TABLE student_fee_ledgers ADD COLUMN totalPrincipalDue DECIMAL(12,2) NOT NULL DEFAULT 0.00");
          if (!feeLedgerInfo.totalPrincipalPaid) await sequelize.query("ALTER TABLE student_fee_ledgers ADD COLUMN totalPrincipalPaid DECIMAL(12,2) NOT NULL DEFAULT 0.00");
          if (!feeLedgerInfo.totalPrincipalOutstanding) await sequelize.query("ALTER TABLE student_fee_ledgers ADD COLUMN totalPrincipalOutstanding DECIMAL(12,2) NOT NULL DEFAULT 0.00");
          if (!feeLedgerInfo.grandTotalOutstanding) await sequelize.query("ALTER TABLE student_fee_ledgers ADD COLUMN grandTotalOutstanding DECIMAL(12,2) NOT NULL DEFAULT 0.00");
        }

        const feeScheduleInfo = await queryInterface.describeTable('student_installment_schedules').catch(() => null);
        if (feeScheduleInfo) {
          if (!feeScheduleInfo.accruedLateFee) await sequelize.query("ALTER TABLE student_installment_schedules ADD COLUMN accruedLateFee DECIMAL(12,2) NOT NULL DEFAULT 0.00");
          if (!feeScheduleInfo.lateFeeCalculatedAt) await sequelize.query("ALTER TABLE student_installment_schedules ADD COLUMN lateFeeCalculatedAt DATETIME NULL");
        }

        const feeAllocInfo = await queryInterface.describeTable('fee_payment_allocations').catch(() => null);
        if (feeAllocInfo) {
          if (!feeAllocInfo.principalComponent) await sequelize.query("ALTER TABLE fee_payment_allocations ADD COLUMN principalComponent DECIMAL(12,2) NOT NULL DEFAULT 0.00");
          if (!feeAllocInfo.lateFeeComponent) await sequelize.query("ALTER TABLE fee_payment_allocations ADD COLUMN lateFeeComponent DECIMAL(12,2) NOT NULL DEFAULT 0.00");
        }

        const updatedTableInfo = await queryInterface.describeTable('users')

        // 2. If physical isActive column exists, migrate data and drop it
        if (updatedTableInfo.isActive) {
          console.log('🔄 Migrating physical isActive values to status...')
          await sequelize.query("UPDATE users SET status = 'INACTIVE' WHERE (isActive = 0 OR isActive = false)")
          await sequelize.query("UPDATE users SET status = 'ACTIVE' WHERE (isActive = 1 OR isActive = true)")

          console.log('🔄 Dropping physical isActive column from users table...')
          if (useSQLite) {
            try {
              await sequelize.query("ALTER TABLE users DROP COLUMN isActive")
            } catch (sqliteDropErr) {
              console.warn('⚠️ SQLite DROP COLUMN fallback:', sqliteDropErr.message)
            }
          } else {
            await sequelize.query("ALTER TABLE users DROP COLUMN isActive")
          }
          console.log('✅ Physical isActive column dropped.')
        }
      }
    } catch (migErr) {
      console.warn('⚠️ Pre-sync migration check skipped/failed:', migErr.message)
    }

    if (useSQLite) {
      await sequelize.sync()
      console.log('✅ Database tables synced')
    } else {
      if (process.env.NODE_ENV !== 'production') {
        await sequelize.sync({ alter: true })
        console.log('✅ Database connected & tables synced')
      } else {
        console.log('✅ Database connected (MySQL sync bypassed in production)')
      }
    }
    
    // Seed AssessmentTypes if empty
    const AssessmentType = require('../models/AssessmentType')
    const count = await AssessmentType.count()
    if (count === 0) {
      await AssessmentType.bulkCreate([
        { code: 'chapter', label: 'Chapter Test', sublabel: 'After every chapter', color: 'blue' },
        { code: 'class', label: 'Class Test', sublabel: 'Sample paper (you create)', color: 'green' },
        { code: 'unit', label: 'Unit Test', sublabel: '3-monthly · scheduled', color: 'yellow' },
        { code: 'term', label: 'Term Examination', sublabel: 'End of term', color: 'red' },
      ])
      console.log('✅ Default Assessment Types seeded')
    }
  } catch (err) {
    console.error('❌ Database connection failed:', err)
    process.exit(1)
  }
}

module.exports = { sequelize, connectDB }
