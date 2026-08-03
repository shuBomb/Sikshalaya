const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const FeeHead = sequelize.define('FeeHead', {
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
    type: DataTypes.STRING(100),
    allowNull: false
  },
  classification: {
    type: DataTypes.ENUM('MANDATORY', 'OPTIONAL'),
    allowNull: false,
    defaultValue: 'MANDATORY'
  },
  recurrence: {
    type: DataTypes.ENUM('RECURRING', 'ONE_TIME'),
    allowNull: false,
    defaultValue: 'RECURRING'
  },
  status: {
    type: DataTypes.ENUM('ACTIVE', 'ARCHIVED'),
    allowNull: false,
    defaultValue: 'ACTIVE'
  },
  displayOrder: {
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
  tableName: 'fee_heads',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['schoolId', 'name'],
      name: 'unique_school_fee_head_name'
    }
  ]
})

module.exports = FeeHead
