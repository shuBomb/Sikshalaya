const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const StudentFeeAssignmentHistory = sequelize.define('StudentFeeAssignmentHistory', {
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
  oldFeeAssignmentId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  newFeeAssignmentId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  action: {
    type: DataTypes.ENUM('ASSIGNED', 'REPLACED', 'REMOVED'),
    allowNull: false
  },
  effectiveDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  reason: {
    type: DataTypes.TEXT,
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
  tableName: 'student_fee_assignment_histories',
  timestamps: true,
  indexes: [
    {
      fields: ['studentFinancialAccountId', 'academicYearId'],
      name: 'idx_student_assignment_history'
    }
  ]
})

module.exports = StudentFeeAssignmentHistory
