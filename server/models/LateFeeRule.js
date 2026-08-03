const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const LateFeeRule = sequelize.define('LateFeeRule', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  schoolId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  feeStructureId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  gracePeriodDays: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  calculationType: {
    type: DataTypes.ENUM('FLAT', 'PERCENTAGE', 'PER_DAY', 'PER_WEEK'),
    allowNull: false,
    defaultValue: 'FLAT'
  },
  rateValue: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  maxCap: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: true
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true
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
  tableName: 'late_fee_rules',
  timestamps: true
})

module.exports = LateFeeRule
