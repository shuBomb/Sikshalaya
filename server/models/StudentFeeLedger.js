const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const StudentFeeLedger = sequelize.define('StudentFeeLedger', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  studentFinancialAccountId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  academicYearId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  totalCharges: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  totalDiscount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  totalLateFee: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  totalPaid: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  totalOutstanding: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  totalPrincipalDue: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  totalPrincipalPaid: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  totalPrincipalOutstanding: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  grandTotalOutstanding: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  status: {
    type: DataTypes.ENUM('CURRENT', 'PARTIALLY_PAID', 'PAID', 'OVERDUE'),
    allowNull: false,
    defaultValue: 'CURRENT'
  },
  lastPaymentDate: {
    type: DataTypes.DATE,
    allowNull: true
  },
  cachedSummaryJson: {
    type: DataTypes.JSON,
    allowNull: true
  }
}, {
  tableName: 'student_fee_ledgers',
  timestamps: true,
  indexes: [
    {
      fields: ['studentFinancialAccountId', 'academicYearId'],
      name: 'idx_ledger_lookup',
      unique: true
    }
  ]
})

module.exports = StudentFeeLedger
