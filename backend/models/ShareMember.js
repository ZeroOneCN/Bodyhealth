const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const ShareMember = sequelize.define('ShareMember', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  group_id: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  role: {
    type: DataTypes.ENUM('owner', 'admin', 'member', 'viewer'),
    allowNull: false,
    defaultValue: 'member'
  }
}, {
  tableName: 'share_members',
  indexes: [
    { fields: ['group_id'] },
    { fields: ['user_id'] },
    { unique: true, fields: ['group_id', 'user_id'] }
  ]
});

module.exports = ShareMember;
