const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const BiochemicalTest = sequelize.define('BiochemicalTest', {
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
  test_date: {
    type: DataTypes.DATEONLY,
    allowNull: false
  },
  test_type: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '检查类型'
  },
  test_name: {
    type: DataTypes.STRING(100),
    allowNull: false,
    comment: '检查项目名称'
  },
  test_value: {
    type: DataTypes.DECIMAL(10, 3),
    allowNull: true,
    comment: '检查数值'
  },
  test_unit: {
    type: DataTypes.STRING(20),
    allowNull: true,
    comment: '单位'
  },
  reference_range: {
    type: DataTypes.STRING(100),
    allowNull: true,
    comment: '参考范围'
  },
  is_normal: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    comment: '是否正常'
  },
  notes: {
    type: DataTypes.TEXT,
    allowNull: true,
    comment: '备注'
  }
}, {
  tableName: 'biochemical_tests',
  indexes: [
    {
      fields: ['user_id', 'test_date']
    }
  ]
});

module.exports = BiochemicalTest;