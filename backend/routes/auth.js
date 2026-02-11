const express = require('express');
const Joi = require('joi');
const { Op } = require('sequelize');
const { User } = require('../models');
const { generateToken, isAdminUser } = require('../middleware/auth');

const router = express.Router();

// 注册验证schema（包含确认密码，并确保与 password 一致）
const registerSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(50).required(),
  email: Joi.string().email().optional().allow(null, ''),
  phone: Joi.string().pattern(/^1[3-9]\d{9}$/).required(),
  password: Joi.string().min(6).required(),
  confirmPassword: Joi.string().valid(Joi.ref('password')).required()
    .messages({ 'any.only': '确认密码与密码不一致' }),
  name: Joi.string().min(1).max(100).required(),
  gender: Joi.string().valid('male', 'female', 'other').optional(),
  birth_date: Joi.date().optional(),
  height: Joi.number().min(0).max(300).optional()
});

// 登录验证schema
const loginSchema = Joi.object({
  account: Joi.string().required(),
  password: Joi.string().required()
});

// 用户注册
router.post('/register', async (req, res) => {
  try {
    const { error, value } = registerSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const uniqueChecks = [{ username: value.username }];
    if (value.email) {
      uniqueChecks.push({ email: value.email });
    }
    if (value.phone) {
      uniqueChecks.push({ phone: value.phone });
    }

    // 检查用户名、邮箱、手机号是否已存在
    const existingUser = await User.findOne({
      where: {
        [Op.or]: uniqueChecks
      }
    });

    if (existingUser) {
      return res.status(409).json({ error: 'Username, email or phone already exists' });
    }

    // 创建新用户
    const user = await User.create({
      ...value,
      password_hash: value.password
    });

    // 生成token
    const token = generateToken(user.id);
    const is_admin = isAdminUser(user);

    res.status(201).json({
      message: 'User registered successfully',
      user: { ...user.toJSON(), is_admin },
      token
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 用户登录
router.post('/login', async (req, res) => {
  try {
    const normalizedBody = {
      account: req.body?.account ?? req.body?.username,
      password: req.body?.password
    };
    const { error, value } = loginSchema.validate(normalizedBody);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    // 查找用户
    const user = await User.findOne({
      where: {
        [Op.or]: [
          { email: value.account },
          { phone: value.account }
        ]
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // 验证密码
    const isValidPassword = await user.validatePassword(value.password);
    
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    if (user.is_banned) {
      return res.status(403).json({
        error: 'User banned',
        error_code: 'USER_BANNED',
        reason: user.banned_reason || '账号已被封禁，请联系管理员'
      });
    }

    // 生成token
    const token = generateToken(user.id);
    const is_admin = isAdminUser(user);

    res.json({
      message: 'Login successful',
      user: { ...user.toJSON(), is_admin },
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
