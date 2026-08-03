const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const StudentInstallmentSchedule = sequelize.define('StudentInstallmentSchedule', {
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
  feeAssignmentId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  sequence: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  dueDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  feeHeadName: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  plannedAmount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  structureVersion: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  installmentName: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  generatorVersion: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: '1.0.0'
  },
  accruedLateFee: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  lateFeeCalculatedAt: {
    type: DataTypes.DATE,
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
  tableName: 'student_installment_schedules',
  timestamps: true,
  indexes: [
    {
      fields: ['studentFinancialAccountId', 'academicYearId'],
      name: 'idx_student_schedule_lookup'
    },
    {
      fields: ['studentFinancialAccountId', 'feeAssignmentId', 'dueDate'],
      name: 'idx_student_schedules_finance'
    }
  ]
})

module.exports = StudentInstallmentSchedule
