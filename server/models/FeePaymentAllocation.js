const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const FeePaymentAllocation = sequelize.define('FeePaymentAllocation', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  paymentId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  installmentScheduleId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  allocatedAmount: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false
  },
  principalComponent: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  },
  lateFeeComponent: {
    type: DataTypes.DECIMAL(12, 2),
    allowNull: false,
    defaultValue: 0.00
  }
}, {
  tableName: 'fee_payment_allocations',
  timestamps: true,
  hooks: {
    beforeUpdate: () => {
      throw new Error('FeePaymentAllocation records are immutable and cannot be updated.')
    },
    beforeDestroy: () => {
      throw new Error('FeePaymentAllocation records are immutable and cannot be deleted.')
    }
  },
  indexes: [
    {
      fields: ['paymentId'],
      name: 'idx_allocation_payment'
    },
    {
      fields: ['installmentScheduleId'],
      name: 'idx_allocation_schedule'
    }
  ]
})

module.exports = FeePaymentAllocation
