const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const BiochemicalUnit = sequelize.define('BiochemicalUnit', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  unit_code: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  unit_label: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  is_enabled: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: true
  }
}, {
  tableName: 'biochemical_units',
  indexes: [
    {
      fields: ['is_enabled']
    }
  ]
});

module.exports = BiochemicalUnit;
