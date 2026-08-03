const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const ReceiptSequence = sequelize.define('ReceiptSequence', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  schoolId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  prefix: {
    type: DataTypes.STRING(20),
    allowNull: false,
    defaultValue: 'REC'
  },
  academicYear: {
    type: DataTypes.STRING(10),
    allowNull: false
  },
  currentVal: {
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
  tableName: 'receipt_sequences',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['schoolId', 'academicYear', 'prefix'],
      name: 'unique_school_year_prefix'
    }
  ]
})

module.exports = ReceiptSequence
