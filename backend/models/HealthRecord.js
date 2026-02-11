const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const HealthRecord = sequelize.define('HealthRecord', {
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
  record_date: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  weight: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    comment: '体重(kg)',
    validate: {
      min: 0,
      max: 999.99
    }
  },
  height: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    comment: '身高(cm)',
    validate: {
      min: 0,
      max: 300
    }
  },
  waist_circumference: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    comment: '腰围(cm)',
    validate: {
      min: 0,
      max: 300
    }
  },
  hip_circumference: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    comment: '臀围(cm)',
    validate: {
      min: 0,
      max: 300
    }
  },
  body_fat_percentage: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    comment: '体脂率(%)',
    validate: {
      min: 0,
      max: 100
    }
  },
  blood_pressure_systolic: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '收缩压',
    validate: {
      min: 0,
      max: 300
    }
  },
  blood_pressure_diastolic: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '舒张压',
    validate: {
      min: 0,
      max: 200
    }
  },
  heart_rate: {
    type: DataTypes.INTEGER,
    allowNull: true,
    comment: '心率',
    validate: {
      min: 0,
      max: 300
    }
  },
  body_temperature: {
    type: DataTypes.DECIMAL(4, 2),
    allowNull: true,
    comment: '体温',
    validate: {
      min: 30.00,
      max: 45.00
    }
  },
  blood_sugar: {
    type: DataTypes.DECIMAL(5, 2),
    allowNull: true,
    comment: '血糖',
    validate: {
      min: 0,
      max: 50.00
    }
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '备注'
  }
}, {
  tableName: 'health_records',
  indexes: [
    {
      fields: ['user_id', 'record_date']
    }
  ]
});

module.exports = HealthRecord;
