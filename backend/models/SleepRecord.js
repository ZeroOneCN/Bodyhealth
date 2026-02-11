const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const SleepRecord = sequelize.define('SleepRecord', {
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
  sleep_date: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  bedtime: {
    type: DataTypes.TIME,
    allowNull: true,
    comment: '就寝时间'
  },
  wake_time: {
    type: DataTypes.TIME,
    allowNull: true,
    comment: '起床时间'
  },
  sleep_duration: {
    type: DataTypes.DECIMAL(4, 2),
    allowNull: true,
    comment: '睡眠时长(小时)',
    validate: {
      min: 0,
      max: 24.00
    }
  },
  sleep_quality: {
    type: DataTypes.ENUM('excellent', 'good', 'fair', 'poor'),
    defaultValue: 'fair',
    comment: '睡眠质量'
  },
  deep_sleep: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '深度睡眠(分钟)',
    validate: {
      min: 0,
      max: 1440
    }
  },
  light_sleep: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '浅度睡眠(分钟)',
    validate: {
      min: 0,
      max: 1440
    }
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '备注(如失眠原因等)'
  }
}, {
  tableName: 'sleep_records',
  indexes: [
    {
      fields: ['user_id', 'sleep_date']
    }
  ]
});

module.exports = SleepRecord;
