const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const VerificationToken = sequelize.define('VerificationToken', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  type: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  destination: {
    type: DataTypes.STRING(150),
    allowNull: false
  },
  codeHash: {
    type: DataTypes.STRING(255),
    allowNull: false
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: false
  },
  attempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false
  },
  maxAttempts: {
    type: DataTypes.INTEGER,
    defaultValue: 5,
    allowNull: false
  },
  consumedAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'verification_tokens',
  indexes: [
    {
      unique: false,
      fields: ['destination', 'type', 'consumedAt']
    }
  ]
})

module.exports = VerificationToken
