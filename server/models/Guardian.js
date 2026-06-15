const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const Guardian = sequelize.define('Guardian', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },

    userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },

    name: {
        type: DataTypes.STRING(100),
        allowNull: false
    },

    phone: {
        type: DataTypes.STRING(20),
        allowNull: false
    },

    email: {
        type: DataTypes.STRING(150),
    },

    profileCompleted: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
    },

    isActive: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
    },

}, {
    tableName: 'guardians',
    hooks: {
        beforeValidate: (guardian) => {
            if (guardian.phone) {
                const { normalizePhone } = require('../utils/phone')
                guardian.phone = normalizePhone(guardian.phone)
            }
        }
    },
    indexes: [
        {
            unique: true,
            fields: ['phone'],
        },
        {
            fields: ['userId'],
        },
    ],
})

module.exports = Guardian
