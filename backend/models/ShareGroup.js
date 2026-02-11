const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const ShareGroup = sequelize.define('ShareGroup', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  owner_user_id: {
    type: DataTypes.INTEGER,
    allowNull: false
  }
}, {
  tableName: 'share_groups',
  indexes: [
    { fields: ['owner_user_id'] }
  ]
});

module.exports = ShareGroup;
