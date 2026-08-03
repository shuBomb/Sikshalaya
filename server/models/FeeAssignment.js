const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const FeeAssignment = sequelize.define('FeeAssignment', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  schoolId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  academicYearId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  feeStructureId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  classId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  studentFinancialAccountId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  assignmentType: {
    type: DataTypes.ENUM('CLASS', 'STUDENT'),
    allowNull: false,
    defaultValue: 'CLASS'
  },
  status: {
    type: DataTypes.ENUM('ACTIVE', 'INACTIVE'),
    allowNull: false,
    defaultValue: 'ACTIVE'
  },
  effectiveDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  closedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  closedBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  remarks: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  notes: {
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
  tableName: 'fee_assignments',
  timestamps: true,
  indexes: [
    {
      fields: ['schoolId', 'academicYearId', 'status'],
      name: 'idx_assignments_lookup'
    },
    {
      fields: ['schoolId', 'classId', 'status'],
      name: 'idx_class_assignments'
    },
    {
      fields: ['schoolId', 'studentFinancialAccountId', 'status'],
      name: 'idx_student_assignments'
    }
  ]
})

module.exports = FeeAssignment
