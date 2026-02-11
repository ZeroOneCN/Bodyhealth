const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const ReminderSetting = sequelize.define('ReminderSetting', {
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
  reminder_type: {
    // 与路由校验和消息服务保持一致
    type: DataTypes.ENUM('health_record', 'meal', 'sleep', 'biochemical_test', 'custom'),
    allowNull: false
  },
  reminder_time: {
    type: DataTypes.TIME,
    allowNull: false,
    comment: '提醒时间'
  },
  is_enabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  message_template: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '提醒消息模板'
  },
  // 逗号分隔的周几(0=周日..6=周六)，为空表示每天
  days_of_week: {
    type: DataTypes.STRING,
    allowNull: true,
    comment: '逗号分隔的周几(0=周日..6=周六)'
  },
  frequency_days: {
    type: DataTypes.INTEGER,
    defaultValue: 1,
    comment: '提醒频率(天)',
    validate: {
      min: 1
    }
  }
}, {
  tableName: 'reminder_settings'
});

module.exports = ReminderSetting;