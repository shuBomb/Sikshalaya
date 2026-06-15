const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const OtpVerification = sequelize.define('OtpVerification', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  phone: {
    type: DataTypes.STRING(20),
    allowNull: false
  },
  code: {
    type: DataTypes.STRING(6),
    allowNull: false
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: false
  },
  verified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false
  },
  usedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  attempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false
  }
}, {
  tableName: 'otp_verifications',
  hooks: {
    beforeValidate: (verification) => {
      if (verification.phone) {
        const { normalizePhone } = require('../utils/phone')
        verification.phone = normalizePhone(verification.phone)
      }
    }
  },
  indexes: [
    {
      unique: false,
      fields: ['phone', 'code', 'verified']
    },
    {
      unique: false,
      fields: ['expiresAt']
    }
  ]
})

module.exports = OtpVerification
