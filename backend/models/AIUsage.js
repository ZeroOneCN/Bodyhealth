const { DataTypes } = require('sequelize');
const { sequelize } = require('../models/database');

const AIUsage = sequelize.define('AIUsage', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    field: 'user_id'
  },
  usage_type: {
    type: DataTypes.ENUM('analysis', 'nutrition'),
    allowNull: false,
    defaultValue: 'analysis',
    field: 'usage_type'
  },
  usage_date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
    field: 'usage_date'
  },
  count: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 1,
    field: 'count'
  }
}, {
  tableName: 'ai_usage',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
  indexes: [
    {
      unique: true,
      fields: ['user_id', 'usage_type', 'usage_date']
    }
  ]
});

module.exports = AIUsage;