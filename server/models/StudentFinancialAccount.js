const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const StudentFinancialAccount = sequelize.define('StudentFinancialAccount', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  studentId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true
  },
  schoolId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  accountNumber: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true
  },
  status: {
    type: DataTypes.ENUM('ACTIVE', 'INACTIVE', 'CLOSED'),
    allowNull: false,
    defaultValue: 'ACTIVE'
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
  tableName: 'student_financial_accounts',
  timestamps: true,
  indexes: [
    {
      fields: ['schoolId', 'studentId'],
      name: 'idx_student_financial_accounts'
    }
  ]
})

module.exports = StudentFinancialAccount
