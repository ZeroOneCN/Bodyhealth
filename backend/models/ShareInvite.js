const { DataTypes } = require('sequelize');
const { sequelize } = require('./database');

const ShareInvite = sequelize.define('ShareInvite', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  group_id: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  inviter_user_id: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  invitee_user_id: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  role: {
    type: DataTypes.ENUM('admin', 'member', 'viewer'),
    allowNull: false,
    defaultValue: 'member'
  },
  status: {
    type: DataTypes.ENUM('pending', 'accepted', 'declined', 'cancelled', 'expired'),
    allowNull: false,
    defaultValue: 'pending'
  },
  expires_at: {
    type: DataTypes.DATE,
    allowNull: true
  }
}, {
  tableName: 'share_invites',
  indexes: [
    { fields: ['group_id'] },
    { fields: ['invitee_user_id'] },
    { fields: ['status'] }
  ]
});

module.exports = ShareInvite;
