const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const AIAnalysis = sequelize.define('AIAnalysis', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    }
  },
  analysis_date: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  data_summary: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '数据摘要'
  },
  ai_suggestions: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: 'AI建议'
  },
  analysis_type: {
    type: DataTypes.ENUM('daily', 'weekly', 'monthly', 'custom'),
    defaultValue: 'daily'
  }
}, {
  tableName: 'ai_analysis',
  indexes: [
    {
      fields: ['user_id', 'analysis_date']
    }
  ]
});

module.exports = AIAnalysis;