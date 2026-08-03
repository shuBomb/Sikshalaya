const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const FeeConcession = sequelize.define('FeeConcession', {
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
  concessionType: {
    type: DataTypes.ENUM('SCHOLARSHIP', 'SIBLING', 'EMPLOYEE', 'MANAGEMENT', 'GOVERNMENT', 'SPECIAL'),
    allowNull: false
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: true
  },
  percentage: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true
  },
  calculatedAmount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  remarks: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  approvedBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  }
}, {
  tableName: 'fee_concessions',
  timestamps: true,
  indexes: [
    {
      fields: ['studentFinancialAccountId', 'academicYearId'],
      name: 'idx_concession_lookup'
    }
  ]
})

module.exports = FeeConcession
