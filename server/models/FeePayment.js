const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const FeePayment = sequelize.define('FeePayment', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  receiptSequenceId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  studentFinancialAccountId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  academicYearId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  paymentDate: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  paymentMethod: {
    type: DataTypes.ENUM('CASH', 'UPI', 'CHEQUE', 'BANK_TRANSFER', 'NEFT', 'RTGS', 'DD', 'CARD'),
    allowNull: false
  },
  paymentSource: {
    type: DataTypes.ENUM('WEB_ADMIN', 'PARENT_APP', 'ACCOUNTANT', 'CASHIER', 'SYSTEM', 'PAYMENT_GATEWAY'),
    allowNull: false,
    defaultValue: 'WEB_ADMIN'
  },
  amount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  referenceNumber: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  remarks: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  collectedBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  status: {
    type: DataTypes.ENUM('PENDING', 'SUCCESS', 'VOID', 'PARTIALLY_REFUNDED', 'REFUNDED', 'FAILED'),
    allowNull: false,
    defaultValue: 'SUCCESS'
  }
}, {
  tableName: 'fee_payments',
  timestamps: true,
  indexes: [
    {
      fields: ['studentFinancialAccountId', 'academicYearId'],
      name: 'idx_payment_lookup'
    },
    {
      fields: ['paymentMethod', 'referenceNumber'],
      name: 'idx_payment_reference'
    }
  ]
})

module.exports = FeePayment
