const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const MealRecord = sequelize.define('MealRecord', {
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
  meal_date: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  meal_type: {
    type: DataTypes.ENUM('breakfast', 'lunch', 'dinner', 'snack'),
    allowNull: false
  },
  meal_time: {
    type: DataTypes.TIME,
    allowNull: true,
    comment: '用餐时间'
  },
  food_description: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '食物描述'
  },
  calories: {
    type: DataTypes.DECIMAL(7, 2),
    allowNull: true,
    comment: '卡路里',
    validate: {
      min: 0
    }
  },
  protein: {
    type: DataTypes.DECIMAL(7, 2),
    allowNull: true,
    comment: '蛋白质',
    validate: {
      min: 0
    }
  },
  carbohydrates: {
    type: DataTypes.DECIMAL(7, 2),
    allowNull: true,
    comment: '碳水化合物',
    validate: {
      min: 0
    }
  },
  fat: {
    type: DataTypes.DECIMAL(7, 2),
    allowNull: true,
    comment: '脂肪',
    validate: {
      min: 0
    }
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '备注'
  }
}, {
  tableName: 'meal_records',
  indexes: [
    {
      fields: ['user_id', 'meal_date']
    }
  ]
});

module.exports = MealRecord;
