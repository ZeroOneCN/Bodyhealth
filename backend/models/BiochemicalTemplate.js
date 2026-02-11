const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const BiochemicalTemplate = sequelize.define('BiochemicalTemplate', {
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
  name: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  test_type: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  is_public: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false
  },
  items: {
    type: DataTypes.TEXT('long'),
    allowNull: false,
    get() {
      const raw = this.getDataValue('items');
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch (_) {
        return [];
      }
    },
    set(value) {
      this.setDataValue('items', JSON.stringify(Array.isArray(value) ? value : []));
    }
  }
}, {
  tableName: 'biochemical_templates',
  indexes: [
    { fields: ['user_id'] },
    { fields: ['is_public'] },
    { unique: true, fields: ['user_id', 'name'] }
  ]
});

module.exports = BiochemicalTemplate;
