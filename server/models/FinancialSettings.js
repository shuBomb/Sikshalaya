const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const FinancialSettings = sequelize.define('FinancialSettings', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  schoolId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true
  },
  receiptPrefix: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'REC'
  },
  receiptFormat: {
    type: DataTypes.STRING(100),
    allowNull: false,
    defaultValue: '[PREFIX]/[YEAR]/[SEQ]'
  },
  currency: {
    type: DataTypes.STRING(10),
    allowNull: false,
    defaultValue: 'INR'
  },
  timezone: {
    type: DataTypes.STRING(50),
    allowNull: false,
    defaultValue: 'Asia/Kolkata'
  },
  taxEnabled: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  taxRate: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  decimalPrecision: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 2
  },
  receiptFooterText: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  receiptLogoUrl: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  reminderScheduleDays: {
    type: DataTypes.JSON,
    allowNull: true
  },
  defaultLateFeeRuleId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  defaultInstallmentPattern: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  defaultReminderDays: {
    type: DataTypes.JSON,
    allowNull: true
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  updatedBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  }
}, {
  tableName: 'financial_settings',
  timestamps: true
})

module.exports = FinancialSettings
