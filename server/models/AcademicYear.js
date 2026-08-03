const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const AcademicYear = sequelize.define('AcademicYear', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  schoolId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  name: {
    type: DataTypes.STRING(20),
    allowNull: false
  },
  startDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  endDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM('ACTIVE', 'CLOSED', 'ARCHIVED'),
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
  tableName: 'academic_years',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['schoolId', 'name'],
      name: 'unique_school_academic_year_name'
    },
    {
      fields: ['schoolId', 'status'],
      name: 'idx_academic_year_status'
    }
  ]
})

module.exports = AcademicYear
