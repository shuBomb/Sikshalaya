const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const FeeStructureItem = sequelize.define('FeeStructureItem', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  feeStructureId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  feeHeadId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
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
  tableName: 'fee_structure_items',
  timestamps: true,
  indexes: [
    {
      unique: true,
      fields: ['feeStructureId', 'feeHeadId'],
      name: 'unique_structure_fee_head'
    }
  ]
})

module.exports = FeeStructureItem
