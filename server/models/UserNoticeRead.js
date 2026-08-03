const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const UserNoticeRead = sequelize.define('UserNoticeRead', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  userId: { type: DataTypes.INTEGER, allowNull: false },
  noticeId: { type: DataTypes.INTEGER, allowNull: false },
  readAt: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, {
  tableName: 'user_notice_reads',
  indexes: [
    {
      unique: true,
      fields: ['userId', 'noticeId']
    }
  ]
})

module.exports = UserNoticeRead
