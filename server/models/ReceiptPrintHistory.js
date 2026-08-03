const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const ReceiptPrintHistory = sequelize.define('ReceiptPrintHistory', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  receiptId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  printedBy: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  printedAt: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  ipAddress: {
    type: DataTypes.STRING(45),
    allowNull: true
  }
}, {
  tableName: 'receipt_print_histories',
  timestamps: false
})

module.exports = ReceiptPrintHistory
