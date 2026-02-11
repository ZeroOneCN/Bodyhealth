const express = require('express');
const Joi = require('joi');
const { ReminderSetting, SystemConfig } = require('../models');
const { Op } = require('sequelize');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const defaultReminderTime = process.env.DEFAULT_REMINDER_TIME || '20:00';
const defaultReminderFrequencyDays = Number.parseInt(process.env.DEFAULT_REMINDER_FREQUENCY_DAYS || '1', 10);
const defaultReminderEnabled = process.env.DEFAULT_REMINDER_ENABLED === undefined
  ? true
  : String(process.env.DEFAULT_REMINDER_ENABLED).toLowerCase() === 'true';
const systemConfigUserId = 0;
const reminderDefaultKeys = [
  'default_reminder_time',
  'default_reminder_frequency_days',
  'default_reminder_enabled'
];

const getSystemReminderDefaults = async () => {
  const configs = await SystemConfig.findAll({
    where: {
      user_id: systemConfigUserId,
      config_key: { [Op.in]: reminderDefaultKeys }
    }
  });
  const map = configs.reduce((acc, item) => {
    acc[item.config_key] = item.config_value;
    return acc;
  }, {});
  const time = typeof map.default_reminder_time === 'string' && map.default_reminder_time.length > 0
    ? map.default_reminder_time
    : defaultReminderTime;
  const freq = Number.parseInt(map.default_reminder_frequency_days || defaultReminderFrequencyDays, 10);
  const enabled = map.default_reminder_enabled === undefined
    ? defaultReminderEnabled
    : String(map.default_reminder_enabled).toLowerCase() === 'true';
  return {
    reminder_time: time,
    frequency_days: Number.isFinite(freq) && freq > 0 ? freq : defaultReminderFrequencyDays,
    is_enabled: enabled
  };
};

const reminderCreateSchema = Joi.object({
  reminder_type: Joi.string().valid('health_record', 'meal', 'sleep', 'biochemical_test', 'custom').required(),
  reminder_time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  is_enabled: Joi.boolean().optional(),
  message_template: Joi.string().optional(),
  frequency_days: Joi.number().min(1).optional(),
  days_of_week: Joi.array().items(Joi.number().integer().min(0).max(6)).optional()
});

const reminderUpdateSchema = Joi.object({
  reminder_type: Joi.string().valid('health_record', 'meal', 'sleep', 'biochemical_test', 'custom').optional(),
  reminder_time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  is_enabled: Joi.boolean().optional(),
  message_template: Joi.string().optional(),
  frequency_days: Joi.number().min(1).optional(),
  days_of_week: Joi.array().items(Joi.number().integer().min(0).max(6)).optional()
});

// 创建提醒设置
router.post('/settings', authenticateToken, async (req, res) => {
  try {
    const { error, value } = reminderCreateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const defaults = await getSystemReminderDefaults();
    const payload = {
      ...defaults,
      ...value,
      user_id: req.user.id
    };
    if (Array.isArray(value.days_of_week)) {
      payload.days_of_week = value.days_of_week.join(',');
    }
    const setting = await ReminderSetting.create(payload);

    res.status(201).json({
      message: 'Reminder setting created successfully',
      setting
    });
  } catch (error) {
    console.error('Create reminder setting error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取提醒设置列表
router.get('/settings', authenticateToken, async (req, res) => {
  try {
    const { reminder_type } = req.query;
    
    const whereClause = { user_id: req.user.id };
    if (reminder_type) {
      whereClause.reminder_type = reminder_type;
    }

    const settings = await ReminderSetting.findAll({
      where: whereClause,
      order: [['reminder_time', 'ASC']]
    });

    res.json({ settings });
  } catch (error) {
    console.error('Get reminder settings error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取单个提醒设置
router.get('/settings/:id', authenticateToken, async (req, res) => {
  try {
    const setting = await ReminderSetting.findOne({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (!setting) {
      return res.status(404).json({ error: 'Reminder setting not found' });
    }

    res.json({ setting });
  } catch (error) {
    console.error('Get reminder setting error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 更新提醒设置
router.put('/settings/:id', authenticateToken, async (req, res) => {
  try {
    const { error, value } = reminderUpdateSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const payload = {};
    Object.keys(value).forEach((key) => {
      if (value[key] !== undefined) {
        payload[key] = value[key];
      }
    });
    if (Array.isArray(payload.days_of_week)) {
      payload.days_of_week = payload.days_of_week.join(',');
    }

    const [updatedRows] = await ReminderSetting.update(payload, {
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (updatedRows === 0) {
      return res.status(404).json({ error: 'Reminder setting not found' });
    }

    const updatedSetting = await ReminderSetting.findByPk(req.params.id);
    res.json({
      message: 'Reminder setting updated successfully',
      setting: updatedSetting
    });
  } catch (error) {
    console.error('Update reminder setting error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 删除提醒设置
router.delete('/settings/:id', authenticateToken, async (req, res) => {
  try {
    const deletedRows = await ReminderSetting.destroy({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (deletedRows === 0) {
      return res.status(404).json({ error: 'Reminder setting not found' });
    }

    res.json({ message: 'Reminder setting deleted successfully' });
  } catch (error) {
    console.error('Delete reminder setting error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 启用/禁用提醒设置
router.patch('/settings/:id/toggle', authenticateToken, async (req, res) => {
  try {
    const setting = await ReminderSetting.findOne({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (!setting) {
      return res.status(404).json({ error: 'Reminder setting not found' });
    }

    setting.is_enabled = !setting.is_enabled;
    await setting.save();

    res.json({
      message: `Reminder setting ${setting.is_enabled ? 'enabled' : 'disabled'} successfully`,
      setting
    });
  } catch (error) {
    console.error('Toggle reminder setting error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取启用的提醒设置（用于定时任务）
router.get('/active', authenticateToken, async (req, res) => {
  try {
    const settings = await ReminderSetting.findAll({
      where: {
        user_id: req.user.id,
        is_enabled: true
      },
      order: [['reminder_time', 'ASC']]
    });

    res.json({ settings });
  } catch (error) {
    console.error('Get active reminder settings error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
