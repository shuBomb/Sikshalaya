const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const ReceiptTemplate = sequelize.define('ReceiptTemplate', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  schoolId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true
  },
  version: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1
  },
  logoUrl: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  headerText: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  footerText: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  signatureUrl: {
    type: DataTypes.STRING(500),
    allowNull: true
  },
  address: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  phone: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  email: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  gstNumber: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  qrPlacement: {
    type: DataTypes.ENUM('BOTTOM_LEFT', 'BOTTOM_RIGHT', 'TOP_RIGHT', 'NONE'),
    allowNull: false,
    defaultValue: 'BOTTOM_RIGHT'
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
  tableName: 'receipt_templates',
  timestamps: true
})

module.exports = ReceiptTemplate
