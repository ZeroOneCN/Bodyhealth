const express = require('express');
const Joi = require('joi');
const { Op } = require('sequelize');
const { ShareGroup, ShareMember, ShareInvite, User, HealthRecord, SleepRecord, MealRecord, BiochemicalTest } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const wechatService = require('../services/wechatService');

const router = express.Router();

const ROLE_PERMISSIONS = {
  owner: ['invite', 'manage_members'],
  admin: ['invite'],
  member: [],
  viewer: []
};
const INVITE_ROLES = ['admin', 'member', 'viewer'];

const hasPermission = (role, permission) => {
  const perms = ROLE_PERMISSIONS[role] || [];
  return perms.includes(permission);
};

const parseId = (value) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
};

const getMembership = async (groupId, userId) => {
  return ShareMember.findOne({
    where: { group_id: groupId, user_id: userId }
  });
};

const parsePaging = (query) => {
  const page = Math.max(1, Number.parseInt(query.page || '1', 10) || 1);
  const limit = Math.max(1, Number.parseInt(query.limit || '10', 10) || 10);
  return { page, limit, offset: (page - 1) * limit };
};

const inviteCreateSchema = Joi.object({
  invitee_account: Joi.string().min(3).required(),
  role: Joi.string().valid(...INVITE_ROLES).default('member')
});

const groupCreateSchema = Joi.object({
  name: Joi.string().min(1).max(100).required()
});

const buildInviteMessage = (groupName, inviterName, role) => {
  const roleMap = {
    admin: '管理员',
    member: '成员',
    viewer: '只读成员'
  };
  const name = inviterName || '成员';
  const groupLabel = groupName || '共享组';
  return `📨 邀请通知\n\n${name} 邀请你加入 ${groupLabel}\n角色：${roleMap[role] || role}\n\n请在“共享与邀请”中处理`;
};

const buildInviteAcceptedMessage = (groupName, inviteeName, role) => {
  const roleMap = {
    admin: '管理员',
    member: '成员',
    viewer: '只读成员'
  };
  const name = inviteeName || '成员';
  const groupLabel = groupName || '共享组';
  return `✅ 邀请已接受\n\n${name} 已加入 ${groupLabel}\n角色：${roleMap[role] || role}`;
};

router.get('/roles', authenticateToken, async (req, res) => {
  res.json({
    roles: Object.keys(ROLE_PERMISSIONS).map((role) => ({
      role,
      permissions: ROLE_PERMISSIONS[role]
    }))
  });
});

router.post('/groups', authenticateToken, async (req, res) => {
  try {
    const { error, value } = groupCreateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }
    const group = await ShareGroup.create({
      name: value.name,
      owner_user_id: req.user.id
    });
    await ShareMember.create({
      group_id: group.id,
      user_id: req.user.id,
      role: 'owner'
    });
    res.status(201).json({ group });
  } catch (error) {
    console.error('Create share group error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/groups', authenticateToken, async (req, res) => {
  try {
    const memberships = await ShareMember.findAll({
      where: { user_id: req.user.id },
      include: [{
        model: ShareGroup,
        as: 'group',
        include: [{ model: User, as: 'owner', attributes: ['id', 'name', 'email', 'phone'] }]
      }],
      order: [['id', 'DESC']]
    });
    const groups = memberships.map((m) => ({
      id: m.group?.id,
      name: m.group?.name,
      role: m.role,
      owner: m.group?.owner
    }));
    res.json({ groups });
  } catch (error) {
    console.error('Get share groups error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/groups/:id', authenticateToken, async (req, res) => {
  try {
    const groupId = parseId(req.params.id);
    if (!groupId) {
      return res.status(400).json({ error: 'Invalid group id' });
    }
    const member = await getMembership(groupId, req.user.id);
    if (!member || member.role !== 'owner') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await ShareGroup.destroy({ where: { id: groupId } });
    res.json({ message: 'Group deleted' });
  } catch (error) {
    console.error('Delete share group error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/groups/:id/members', authenticateToken, async (req, res) => {
  try {
    const groupId = parseId(req.params.id);
    if (!groupId) {
      return res.status(400).json({ error: 'Invalid group id' });
    }
    const member = await getMembership(groupId, req.user.id);
    if (!member) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const members = await ShareMember.findAll({
      where: { group_id: groupId },
      include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email', 'phone'] }],
      order: [['id', 'ASC']]
    });
    res.json({
      members: members.map((m) => ({
        id: m.id,
        role: m.role,
        user: m.user
      }))
    });
  } catch (error) {
    console.error('Get share members error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/groups/:id/members/:memberId', authenticateToken, async (req, res) => {
  try {
    const groupId = parseId(req.params.id);
    const memberId = parseId(req.params.memberId);
    if (!groupId || !memberId) {
      return res.status(400).json({ error: 'Invalid group id' });
    }
    const operator = await getMembership(groupId, req.user.id);
    if (!operator || operator.role !== 'owner') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const target = await getMembership(groupId, memberId);
    if (!target) {
      return res.status(404).json({ error: 'Member not found' });
    }
    if (target.role === 'owner') {
      return res.status(400).json({ error: 'Owner cannot be removed' });
    }
    await ShareMember.destroy({ where: { group_id: groupId, user_id: memberId } });
    await ShareInvite.destroy({ where: { group_id: groupId, invitee_user_id: memberId } });
    res.json({ message: 'Member removed' });
  } catch (error) {
    console.error('Remove share member error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/groups/:id/leave', authenticateToken, async (req, res) => {
  try {
    const groupId = parseId(req.params.id);
    if (!groupId) {
      return res.status(400).json({ error: 'Invalid group id' });
    }
    const member = await getMembership(groupId, req.user.id);
    if (!member) {
      return res.status(404).json({ error: 'Membership not found' });
    }
    if (member.role === 'owner') {
      return res.status(400).json({ error: 'Owner cannot leave' });
    }
    await ShareMember.destroy({ where: { group_id: groupId, user_id: req.user.id } });
    res.json({ message: 'Left group' });
  } catch (error) {
    console.error('Leave share group error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/groups/:id/invites', authenticateToken, async (req, res) => {
  try {
    const groupId = parseId(req.params.id);
    if (!groupId) {
      return res.status(400).json({ error: 'Invalid group id' });
    }
    const { error, value } = inviteCreateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }
    const member = await getMembership(groupId, req.user.id);
    if (!member || !hasPermission(member.role, 'invite')) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const invitee = await User.findOne({
      where: {
        [Op.or]: [
          { email: value.invitee_account },
          { phone: value.invitee_account },
          { username: value.invitee_account }
        ]
      }
    });
    if (!invitee) {
      return res.status(404).json({ error: 'Invitee not found' });
    }
    if (invitee.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot invite yourself' });
    }
    const existingMember = await getMembership(groupId, invitee.id);
    if (existingMember) {
      return res.status(409).json({ error: 'User already in group' });
    }
    const group = await ShareGroup.findByPk(groupId);
    const inviter = await User.findByPk(req.user.id);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const existingInvite = await ShareInvite.findOne({
      where: {
        group_id: groupId,
        invitee_user_id: invitee.id,
        status: 'pending'
      }
    });
    if (existingInvite) {
      await existingInvite.update({ role: value.role, expires_at: expiresAt });
      await wechatService.sendTextMessage(
        invitee.id,
        buildInviteMessage(group?.name, inviter?.name || inviter?.username || inviter?.email || inviter?.phone, value.role),
        { eventType: 'share_invite_created' }
      );
      return res.json({ invite: existingInvite });
    }
    const invite = await ShareInvite.create({
      group_id: groupId,
      inviter_user_id: req.user.id,
      invitee_user_id: invitee.id,
      role: value.role,
      status: 'pending',
      expires_at: expiresAt
    });
    await wechatService.sendTextMessage(
      invitee.id,
      buildInviteMessage(group?.name, inviter?.name || inviter?.username || inviter?.email || inviter?.phone, value.role),
      { eventType: 'share_invite_created' }
    );
    res.status(201).json({ invite });
  } catch (error) {
    console.error('Create share invite error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/invites', authenticateToken, async (req, res) => {
  try {
    const now = new Date();
    const invites = await ShareInvite.findAll({
      where: {
        invitee_user_id: req.user.id,
        status: 'pending'
      },
      include: [
        { model: ShareGroup, as: 'group' },
        { model: User, as: 'inviter', attributes: ['id', 'name', 'email', 'phone'] }
      ],
      order: [['id', 'DESC']]
    });
    const result = [];
    for (const invite of invites) {
      if (invite.expires_at && invite.expires_at < now) {
        await invite.update({ status: 'expired' });
        continue;
      }
      result.push(invite);
    }
    res.json({
      invites: result.map((inv) => ({
        id: inv.id,
        role: inv.role,
        status: inv.status,
        expires_at: inv.expires_at,
        group: inv.group ? { id: inv.group.id, name: inv.group.name } : null,
        inviter: inv.inviter
      }))
    });
  } catch (error) {
    console.error('Get share invites error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/groups/:id/members/:memberId/health-records', authenticateToken, async (req, res) => {
  try {
    const groupId = parseId(req.params.id);
    const memberId = parseId(req.params.memberId);
    if (!groupId || !memberId) {
      return res.status(400).json({ error: 'Invalid group id' });
    }
    const viewer = await getMembership(groupId, req.user.id);
    const target = await getMembership(groupId, memberId);
    if (!viewer || !target) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { page, limit, offset } = parsePaging(req.query);
    const whereClause = { user_id: memberId };
    if (req.query.start_date && req.query.end_date) {
      whereClause.record_date = {
        [Op.between]: [req.query.start_date, req.query.end_date]
      };
    }
    const { count, rows } = await HealthRecord.findAndCountAll({
      where: whereClause,
      order: [['record_date', 'DESC']],
      limit,
      offset
    });
    res.json({
      records: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get shared health records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/groups/:id/members/:memberId/sleep-records', authenticateToken, async (req, res) => {
  try {
    const groupId = parseId(req.params.id);
    const memberId = parseId(req.params.memberId);
    if (!groupId || !memberId) {
      return res.status(400).json({ error: 'Invalid group id' });
    }
    const viewer = await getMembership(groupId, req.user.id);
    const target = await getMembership(groupId, memberId);
    if (!viewer || !target) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { page, limit, offset } = parsePaging(req.query);
    const whereClause = { user_id: memberId };
    if (req.query.start_date && req.query.end_date) {
      whereClause.sleep_date = {
        [Op.between]: [req.query.start_date, req.query.end_date]
      };
    }
    const { count, rows } = await SleepRecord.findAndCountAll({
      where: whereClause,
      order: [['sleep_date', 'DESC']],
      limit,
      offset
    });
    res.json({
      records: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get shared sleep records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/groups/:id/members/:memberId/meal-records', authenticateToken, async (req, res) => {
  try {
    const groupId = parseId(req.params.id);
    const memberId = parseId(req.params.memberId);
    if (!groupId || !memberId) {
      return res.status(400).json({ error: 'Invalid group id' });
    }
    const viewer = await getMembership(groupId, req.user.id);
    const target = await getMembership(groupId, memberId);
    if (!viewer || !target) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { page, limit, offset } = parsePaging(req.query);
    const whereClause = { user_id: memberId };
    if (req.query.start_date && req.query.end_date) {
      whereClause.meal_date = {
        [Op.between]: [req.query.start_date, req.query.end_date]
      };
    }
    const { count, rows } = await MealRecord.findAndCountAll({
      where: whereClause,
      order: [['meal_date', 'DESC']],
      limit,
      offset
    });
    res.json({
      records: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get shared meal records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/groups/:id/members/:memberId/biochemical-tests', authenticateToken, async (req, res) => {
  try {
    const groupId = parseId(req.params.id);
    const memberId = parseId(req.params.memberId);
    if (!groupId || !memberId) {
      return res.status(400).json({ error: 'Invalid group id' });
    }
    const viewer = await getMembership(groupId, req.user.id);
    const target = await getMembership(groupId, memberId);
    if (!viewer || !target) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { page, limit, offset } = parsePaging(req.query);
    const whereClause = { user_id: memberId };
    if (req.query.start_date && req.query.end_date) {
      whereClause.test_date = {
        [Op.between]: [req.query.start_date, req.query.end_date]
      };
    }
    const { count, rows } = await BiochemicalTest.findAndCountAll({
      where: whereClause,
      order: [['test_date', 'DESC']],
      limit,
      offset
    });
    res.json({
      records: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get shared biochemical tests error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/invites/:id/accept', authenticateToken, async (req, res) => {
  try {
    const invite = await ShareInvite.findOne({
      where: { id: req.params.id, invitee_user_id: req.user.id }
    });
    if (!invite) {
      return res.status(404).json({ error: 'Invite not found' });
    }
    if (invite.status !== 'pending') {
      return res.status(409).json({ error: 'Invite is not pending' });
    }
    if (invite.expires_at && invite.expires_at < new Date()) {
      await invite.update({ status: 'expired' });
      return res.status(410).json({ error: 'Invite expired' });
    }
    const [member] = await ShareMember.findOrCreate({
      where: { group_id: invite.group_id, user_id: req.user.id },
      defaults: { role: invite.role }
    });
    if (member.role !== invite.role) {
      await member.update({ role: invite.role });
    }
    await invite.update({ status: 'accepted' });
    const group = await ShareGroup.findByPk(invite.group_id);
    const invitee = await User.findByPk(req.user.id);
    if (invite.inviter_user_id) {
      await wechatService.sendTextMessage(
        invite.inviter_user_id,
        buildInviteAcceptedMessage(group?.name, invitee?.name || invitee?.username || invitee?.email || invitee?.phone, invite.role),
        { eventType: 'share_invite_accepted' }
      );
    }
    res.json({ member });
  } catch (error) {
    console.error('Accept share invite error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/invites/:id/decline', authenticateToken, async (req, res) => {
  try {
    const invite = await ShareInvite.findOne({
      where: { id: req.params.id, invitee_user_id: req.user.id }
    });
    if (!invite) {
      return res.status(404).json({ error: 'Invite not found' });
    }
    if (invite.status !== 'pending') {
      return res.status(409).json({ error: 'Invite is not pending' });
    }
    await invite.update({ status: 'declined' });
    res.json({ message: 'Invite declined' });
  } catch (error) {
    console.error('Decline share invite error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/invites/:id', authenticateToken, async (req, res) => {
  try {
    const invite = await ShareInvite.findOne({
      where: { id: req.params.id, inviter_user_id: req.user.id }
    });
    if (!invite) {
      return res.status(404).json({ error: 'Invite not found' });
    }
    if (invite.status !== 'pending') {
      return res.status(409).json({ error: 'Invite is not pending' });
    }
    await invite.update({ status: 'cancelled' });
    res.json({ message: 'Invite cancelled' });
  } catch (error) {
    console.error('Cancel share invite error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
