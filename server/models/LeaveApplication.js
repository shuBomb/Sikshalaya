const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const LeaveApplication = sequelize.define('LeaveApplication', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  schoolId: { type: DataTypes.INTEGER, allowNull: false },
  teacherId: { type: DataTypes.INTEGER, allowNull: false },
  leaveType: { 
    type: DataTypes.ENUM('Casual Leave', 'Sick Leave', 'Earned Leave', 'Maternity/Paternity Leave', 'Other'), 
    allowNull: false 
  },
  startDate: { type: DataTypes.DATEONLY, allowNull: false },
  endDate: { type: DataTypes.DATEONLY, allowNull: false },
  reason: { type: DataTypes.TEXT, allowNull: false },
  status: { 
    type: DataTypes.ENUM('Pending', 'Approved', 'Rejected'), 
    defaultValue: 'Pending' 
  },
  adminComments: { type: DataTypes.TEXT, allowNull: true },
}, {
  tableName: 'leave_applications',
  timestamps: true
})

module.exports = LeaveApplication
