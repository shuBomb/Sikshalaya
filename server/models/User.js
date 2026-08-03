const { DataTypes } = require('sequelize')
const bcrypt = require('bcryptjs')
const { sequelize } = require('../config/db')

const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING(100), allowNull: false },
  email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  password: { type: DataTypes.STRING(255), allowNull: false },
  role: { type: DataTypes.ENUM('superadmin', 'principal', 'teacher', 'parent', 'accountant', 'cashier', 'office_staff'), allowNull: false },
  schoolId: { type: DataTypes.INTEGER, allowNull: true },
  phone: { type: DataTypes.STRING(20) },
  avatar: { type: DataTypes.STRING(500) },
  status: { type: DataTypes.ENUM('ACTIVE', 'INACTIVE', 'ARCHIVED'), allowNull: false, defaultValue: 'ACTIVE' },
  archivedAt: { type: DataTypes.DATE },
  archivedBy: { type: DataTypes.INTEGER },
  restoredAt: { type: DataTypes.DATE },
  restoredBy: { type: DataTypes.INTEGER },
  isActive: {
    type: DataTypes.VIRTUAL,
    get() {
      return this.status === 'ACTIVE';
    }
  },
  lastLogin: { type: DataTypes.DATE },
  normsAcceptedVersion: { type: DataTypes.INTEGER, defaultValue: 0 },
  normsAcceptedAt: { type: DataTypes.DATE },
  tokenVersion: { type: DataTypes.INTEGER, defaultValue: 0, allowNull: false },
}, {
  tableName: 'users',
  indexes: [
    {
      unique: true,
      fields: ['role', 'phone'],
      name: 'unique_role_phone'
    }
  ],
  hooks: {
    beforeValidate: (user) => {
      if (user.phone) {
        const { normalizePhone } = require('../utils/phone')
        user.phone = normalizePhone(user.phone)
      }
    },
    beforeSave: async (user) => {
      if (user.changed('password')) {
        user.password = await bcrypt.hash(user.password, 12)
      }
    },
    afterSave: async (user, options) => {
      if (user.role === 'parent' && user.changed('phone')) {
        const { Guardian } = require('./index')
        await Guardian.update(
          { phone: user.phone },
          { where: { userId: user.id }, transaction: options?.transaction }
        )
      }
    }
  },
})

User.prototype.matchPassword = function (entered) {
  return bcrypt.compare(entered, this.password)
}

module.exports = User
