const { DataTypes } = require('sequelize')
const { sequelize } = require('../config/db')

const FeeBackgroundJob = sequelize.define('FeeBackgroundJob', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  schoolId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  assignmentId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  jobType: {
    type: DataTypes.ENUM('SCHEDULE_GENERATION'),
    allowNull: false,
    defaultValue: 'SCHEDULE_GENERATION'
  },
  status: {
    type: DataTypes.ENUM('QUEUED', 'RUNNING', 'RETRYING', 'COMPLETED', 'FAILED'),
    allowNull: false,
    defaultValue: 'QUEUED'
  },
  retryCount: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  durationMs: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  startedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  completedAt: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'fee_background_jobs',
  timestamps: true,
  indexes: [
    {
      fields: ['schoolId', 'status'],
      name: 'idx_background_job_status'
    },
    {
      fields: ['assignmentId'],
      name: 'idx_background_job_assignment'
    }
  ]
})

module.exports = FeeBackgroundJob
