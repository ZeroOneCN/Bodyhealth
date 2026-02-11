const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const SystemConfig = sequelize.define('SystemConfig', {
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
  config_key: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  config_value: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  description: {
    type: DataTypes.STRING(255),
    allowNull: true,
    comment: '配置描述'
  }
}, {
  tableName: 'system_configs',
  indexes: [
    {
      unique: true,
      fields: ['user_id', 'config_key']
    }
  ]
});

module.exports = SystemConfig;