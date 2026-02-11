const express = require('express');
const Joi = require('joi');
const { SystemConfig } = require('../models');
const { authenticateToken, isAdminUser } = require('../middleware/auth');

const router = express.Router();
const systemConfigUserId = 0;
const systemConfigKeys = [
  'threshold_bp_systolic_low',
  'threshold_bp_systolic_high',
  'threshold_bp_diastolic_low',
  'threshold_bp_diastolic_high',
  'threshold_blood_sugar_low',
  'threshold_blood_sugar_high',
  'threshold_weight_change_pct',
  'default_reminder_time',
  'default_reminder_frequency_days',
  'default_reminder_enabled',
  'weekly_report_cron',
  'ai_daily_limit',
  'ai_nutrition_daily_limit',
  'webhook_min_interval_seconds',
  'deepseek_api_url',
  'deepseek_api_key'
];
const userEditableKeys = [
  'wechat_webhook_url',
  'wechat_webhook_enabled',
  'wechat_webhook_events'
];
const resolveConfigOwner = (user, key) => {
  if (systemConfigKeys.includes(key)) {
    if (!isAdminUser(user)) return null;
    return systemConfigUserId;
  }
  if (userEditableKeys.includes(key)) {
    return user.id;
  }
  if (!isAdminUser(user)) return null;
  return user.id;
};

// 配置验证schema
const configSchema = Joi.object({
  config_key: Joi.string().required(),
  config_value: Joi.string().required(),
  description: Joi.string().optional()
});

// 获取用户配置
router.get('/', authenticateToken, async (req, res) => {
  try {
    const scope = String(req.query.scope || '').toLowerCase();
    const userId = scope === 'system' && isAdminUser(req.user) ? systemConfigUserId : req.user.id;
    const configs = await SystemConfig.findAll({
      where: { user_id: userId }
    });

    const configMap = {};
    configs.forEach(config => {
      if (scope !== 'system' && systemConfigKeys.includes(config.config_key)) return;
      configMap[config.config_key] = {
        value: config.config_value,
        description: config.description
      };
    });

    res.json({ configs: configMap });
  } catch (error) {
    console.error('Get configs error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取单个配置
router.get('/:key', authenticateToken, async (req, res) => {
  try {
    const ownerId = resolveConfigOwner(req.user, req.params.key);
    if (ownerId === null) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const config = await SystemConfig.findOne({
      where: {
        user_id: ownerId,
        config_key: req.params.key
      }
    });

    if (!config) {
      return res.status(404).json({ error: 'Configuration not found' });
    }

    res.json({ 
      config: {
        key: config.config_key,
        value: config.config_value,
        description: config.description
      }
    });
  } catch (error) {
    console.error('Get config error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 设置配置
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { error, value } = configSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }
    const ownerId = resolveConfigOwner(req.user, value.config_key);
    if (ownerId === null) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const [config, created] = await SystemConfig.findOrCreate({
      where: {
        user_id: ownerId,
        config_key: value.config_key
      },
      defaults: {
        user_id: ownerId,
        config_key: value.config_key,
        config_value: value.config_value,
        description: value.description
      }
    });

    if (!created) {
      await config.update({
        config_value: value.config_value,
        description: value.description
      });
    }

    res.json({
      message: created ? 'Configuration created successfully' : 'Configuration updated successfully',
      config: {
        key: config.config_key,
        value: config.config_value,
        description: config.description
      }
    });
  } catch (error) {
    console.error('Set config error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 批量设置配置
router.post('/batch', authenticateToken, async (req, res) => {
  try {
    const { configs } = req.body;
    
    if (!Array.isArray(configs)) {
      return res.status(400).json({ error: 'Configs must be an array' });
    }

    const results = [];
    
    for (const configData of configs) {
      const { error, value } = configSchema.validate(configData);
      if (error) {
        return res.status(400).json({ error: `Invalid config: ${error.details[0].message}` });
      }
      const ownerId = resolveConfigOwner(req.user, value.config_key);
      if (ownerId === null) {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const [config, created] = await SystemConfig.findOrCreate({
        where: {
          user_id: ownerId,
          config_key: value.config_key
        },
        defaults: {
          user_id: ownerId,
          config_key: value.config_key,
          config_value: value.config_value,
          description: value.description
        }
      });

      if (!created) {
        await config.update({
          config_value: value.config_value,
          description: value.description
        });
      }

      results.push({
        key: config.config_key,
        value: config.config_value,
        description: config.description,
        created
      });
    }

    res.json({
      message: 'Configurations updated successfully',
      results
    });
  } catch (error) {
    console.error('Batch set configs error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 删除配置
router.delete('/:key', authenticateToken, async (req, res) => {
  try {
    const ownerId = resolveConfigOwner(req.user, req.params.key);
    if (ownerId === null) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const deletedRows = await SystemConfig.destroy({
      where: {
        user_id: ownerId,
        config_key: req.params.key
      }
    });

    if (deletedRows === 0) {
      return res.status(404).json({ error: 'Configuration not found' });
    }

    res.json({ message: 'Configuration deleted successfully' });
  } catch (error) {
    console.error('Delete config error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
