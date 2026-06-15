const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const StudentGuardian = sequelize.define('StudentGuardian', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
    },

    studentId: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },

    guardianId: {
        type: DataTypes.INTEGER,
        allowNull: false,
    },

    relation: {
        type: DataTypes.STRING(50),
        allowNull: false,
    },

    isPrimary: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
    },

}, {
    tableName: 'student_guardians',

    indexes: [
        {
            unique: true,
            fields: ['studentId', 'guardianId'],
        },
        {
            fields: ['guardianId'],
        },
    ],
})

module.exports = StudentGuardian