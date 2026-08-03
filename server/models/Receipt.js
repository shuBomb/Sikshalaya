const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const Receipt = sequelize.define('Receipt', {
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
  paymentId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  receiptSequenceId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  prefix: {
    type: DataTypes.STRING(20),
    allowNull: false
  },
  sequenceNumber: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  academicYearCode: {
    type: DataTypes.STRING(10),
    allowNull: false
  },
  receiptDate: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  status: {
    type: DataTypes.ENUM('PENDING', 'GENERATING', 'GENERATED', 'FAILED', 'VOID', 'REPLACED'),
    allowNull: false,
    defaultValue: 'PENDING'
  },
  receiptSnapshot: {
    type: DataTypes.JSON,
    allowNull: false
  },
  verificationToken: {
    type: DataTypes.STRING(100),
    allowNull: false,
    unique: true
  },
  generatedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  generatedBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  voidedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  voidedBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  replacementReason: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  replacementReceiptId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  originalReceiptId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  pdfPath: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  retryCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  maxRetry: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 5
  },
  nextRetryAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  receiptRegenerationCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  lastRegeneratedAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'receipts',
  timestamps: true,
  hooks: {
    beforeUpdate: (instance) => {
      const immutableFields = [
        'schoolId', 'academicYearId', 'paymentId', 'receiptSequenceId',
        'prefix', 'sequenceNumber', 'academicYearCode', 'verificationToken'
      ]
      immutableFields.forEach(f => {
        if (instance.changed(f)) {
          throw new Error(`Receipt attribute '${f}' is immutable and cannot be updated.`)
        }
      })
    },
    beforeDestroy: () => {
      throw new Error('Receipt records are immutable and cannot be deleted.')
    }
  },
  indexes: [
    {
      fields: ['schoolId', 'prefix', 'sequenceNumber', 'academicYearCode'],
      name: 'idx_receipt_unique_number',
      unique: true
    },
    {
      fields: ['paymentId'],
      name: 'idx_receipt_payment'
    },
    {
      fields: ['verificationToken'],
      name: 'idx_receipt_verification_token',
      unique: true
    }
  ]
})

module.exports = Receipt
