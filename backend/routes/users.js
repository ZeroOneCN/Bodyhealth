const express = require('express');
const Joi = require('joi');
const { Op } = require('sequelize');
const { User, HealthRecord, SleepRecord, MealRecord, BiochemicalTest, AIAnalysis } = require('../models');
const { authenticateToken, isAdminUser, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const parseId = (value) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
};

const parsePaging = (query) => {
  const page = Math.max(1, Number.parseInt(query.page || '1', 10) || 1);
  const limit = Math.max(1, Number.parseInt(query.limit || '10', 10) || 10);
  return { page, limit, offset: (page - 1) * limit };
};

// 用户更新验证schema
const updateUserSchema = Joi.object({
  name: Joi.string().min(1).max(100).optional(),
  email: Joi.string().email().optional().allow(null, ''),
  phone: Joi.string().pattern(/^1[3-9]\d{9}$/).required(),
  gender: Joi.string().valid('male', 'female', 'other').optional(),
  birth_date: Joi.date().optional(),
  height: Joi.number().min(0).max(300).optional()
});
const banUserSchema = Joi.object({
  reason: Joi.string().trim().min(1).max(500).required()
});

router.get('/admin/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { page, limit, offset } = parsePaging(req.query);
    const keyword = String(req.query.keyword || '').trim();
    const whereClause = {};
    if (keyword) {
      whereClause[Op.or] = [
        { username: { [Op.like]: `%${keyword}%` } },
        { name: { [Op.like]: `%${keyword}%` } },
        { email: { [Op.like]: `%${keyword}%` } },
        { phone: { [Op.like]: `%${keyword}%` } }
      ];
    }
    const { count, rows } = await User.findAndCountAll({
      where: whereClause,
      order: [['id', 'ASC']],
      limit,
      offset
    });
    res.json({
      users: rows.map((u) => ({ ...u.toJSON(), is_admin: isAdminUser(u) })),
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Admin get users error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/admin/users/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = parseId(req.params.id);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user: { ...user.toJSON(), is_admin: isAdminUser(user) } });
  } catch (error) {
    console.error('Admin get user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/admin/users/:id/ban', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = parseId(req.params.id);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const { error, value } = banUserSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    await user.update({
      is_banned: true,
      banned_reason: value.reason,
      banned_at: new Date()
    });
    res.json({ message: 'User banned', user: { ...user.toJSON(), is_admin: isAdminUser(user) } });
  } catch (error) {
    console.error('Admin ban user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/admin/users/:id/unban', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = parseId(req.params.id);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    await user.update({
      is_banned: false,
      banned_reason: null,
      banned_at: null
    });
    res.json({ message: 'User unbanned', user: { ...user.toJSON(), is_admin: isAdminUser(user) } });
  } catch (error) {
    console.error('Admin unban user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/admin/users/:id/health-records', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = parseId(req.params.id);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const { page, limit, offset } = parsePaging(req.query);
    const whereClause = { user_id: userId };
    if (req.query.start_date && req.query.end_date) {
      whereClause.record_date = {
        [Op.between]: [req.query.start_date, req.query.end_date]
      };
    }
    const { count, rows } = await HealthRecord.findAndCountAll({
      where: whereClause,
      order: [['record_date', 'DESC'], ['id', 'DESC']],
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
    console.error('Admin get user health records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/admin/users/:id/sleep-records', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = parseId(req.params.id);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const { page, limit, offset } = parsePaging(req.query);
    const whereClause = { user_id: userId };
    if (req.query.start_date && req.query.end_date) {
      whereClause.sleep_date = {
        [Op.between]: [req.query.start_date, req.query.end_date]
      };
    }
    const { count, rows } = await SleepRecord.findAndCountAll({
      where: whereClause,
      order: [['sleep_date', 'DESC'], ['id', 'DESC']],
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
    console.error('Admin get user sleep records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/admin/users/:id/meal-records', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = parseId(req.params.id);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const { page, limit, offset } = parsePaging(req.query);
    const whereClause = { user_id: userId };
    if (req.query.start_date && req.query.end_date) {
      whereClause.meal_date = {
        [Op.between]: [req.query.start_date, req.query.end_date]
      };
    }
    const { count, rows } = await MealRecord.findAndCountAll({
      where: whereClause,
      order: [['meal_date', 'DESC'], ['id', 'DESC']],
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
    console.error('Admin get user meal records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/admin/users/:id/biochemical-tests', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = parseId(req.params.id);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const { page, limit, offset } = parsePaging(req.query);
    const whereClause = { user_id: userId };
    if (req.query.start_date && req.query.end_date) {
      whereClause.test_date = {
        [Op.between]: [req.query.start_date, req.query.end_date]
      };
    }
    const { count, rows } = await BiochemicalTest.findAndCountAll({
      where: whereClause,
      order: [['test_date', 'DESC'], ['id', 'DESC']],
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
    console.error('Admin get user biochemical tests error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/admin/users/:id/ai-analyses', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = parseId(req.params.id);
    if (!userId) {
      return res.status(400).json({ error: 'Invalid user id' });
    }
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const { page, limit, offset } = parsePaging(req.query);
    const whereClause = { user_id: userId };
    if (req.query.start_date && req.query.end_date) {
      whereClause.analysis_date = {
        [Op.between]: [req.query.start_date, req.query.end_date]
      };
    }
    const { count, rows } = await AIAnalysis.findAndCountAll({
      where: whereClause,
      order: [['analysis_date', 'DESC'], ['id', 'DESC']],
      limit,
      offset
    });
    res.json({
      analyses: rows,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Admin get user analyses error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取当前用户信息
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    res.json({ user: { ...req.user.toJSON(), is_admin: isAdminUser(req.user) } });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 更新用户信息
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { error, value } = updateUserSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    // 检查邮箱是否已被其他用户使用
    if (value.email && value.email !== req.user.email) {
      const existingUser = await User.findOne({
        where: { email: value.email }
      });
      if (existingUser) {
        return res.status(409).json({ error: 'Email already exists' });
      }
    }

    // 检查手机号是否已被其他用户使用
    if (value.phone && value.phone !== req.user.phone) {
      const existingPhone = await User.findOne({
        where: { phone: value.phone }
      });
      if (existingPhone) {
        return res.status(409).json({ error: 'Phone already exists' });
      }
    }

    await req.user.update(value);
    
    res.json({
      message: 'Profile updated successfully',
      user: { ...req.user.toJSON(), is_admin: isAdminUser(req.user) }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/email-prompt/dismiss', authenticateToken, async (req, res) => {
  try {
    await req.user.update({ email_prompt_dismissed_at: new Date() });
    res.json({
      message: 'Email prompt dismissed',
      user: { ...req.user.toJSON(), is_admin: isAdminUser(req.user) }
    });
  } catch (error) {
    console.error('Dismiss email prompt error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
