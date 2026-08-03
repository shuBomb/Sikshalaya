const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const DeviceToken = sequelize.define('DeviceToken', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  token: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true
  },
  deviceType: {
    type: DataTypes.STRING(50)
  },
  deviceId: {
    type: DataTypes.STRING(255)
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  lastUsedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  }
}, {
  tableName: 'device_tokens',
  indexes: [
    {
      fields: ['userId']
    },
    {
      fields: ['token']
    }
  ]
})

module.exports = DeviceToken
