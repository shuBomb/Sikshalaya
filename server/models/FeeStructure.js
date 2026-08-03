const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const FeeStructure = sequelize.define('FeeStructure', {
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
  name: {
    type: DataTypes.STRING(150),
    allowNull: false
  },
  version: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1
  },
  effectiveFrom: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  effectiveTo: {
    type: DataTypes.DATEONLY,
    allowNull: true
  },
  installmentSchedule: {
    type: DataTypes.JSON,
    allowNull: true
  },
  status: {
    type: DataTypes.ENUM('DRAFT', 'ACTIVE', 'ARCHIVED', 'SUPERSEDED'),
    allowNull: false,
    defaultValue: 'DRAFT'
  },
  versionLock: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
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
  tableName: 'fee_structures',
  timestamps: true,
  version: 'versionLock',
  indexes: [
    {
      unique: true,
      fields: ['schoolId', 'academicYearId', 'name', 'version'],
      name: 'unique_school_year_structure_name_version'
    },
    {
      fields: ['schoolId', 'status', 'academicYearId'],
      name: 'idx_fee_structures_lookup'
    }
  ]
})

module.exports = FeeStructure
