const express = require('express');
const Joi = require('joi');
const { authenticateToken } = require('../middleware/auth');
const wechatService = require('../services/wechatService');
const { SystemConfig } = require('../models');

const router = express.Router();
const webhookUsage = new Map();
const webhookMinIntervalSeconds = Number.parseInt(process.env.WEBHOOK_MIN_INTERVAL_SECONDS || '10', 10);
const webhookDailyLimit = Number.parseInt(process.env.WEBHOOK_DAILY_LIMIT || '200', 10);

const getDateKey = () => new Date().toISOString().slice(0, 10);
const checkWebhookQuota = (userId) => {
  if (Number.isFinite(webhookDailyLimit) && webhookDailyLimit > 0) {
    const key = `count:${userId}:${getDateKey()}`;
    const count = webhookUsage.get(key) || 0;
    if (count >= webhookDailyLimit) return { allowed: false, limit: webhookDailyLimit };
    webhookUsage.set(key, count + 1);
  }
  if (Number.isFinite(webhookMinIntervalSeconds) && webhookMinIntervalSeconds > 0) {
    const lastKey = `last:${userId}`;
    const last = webhookUsage.get(lastKey);
    const now = Date.now();
    if (last && now - last < webhookMinIntervalSeconds * 1000) {
      return { allowed: false, cooldownSeconds: webhookMinIntervalSeconds };
    }
    webhookUsage.set(lastKey, now);
  }
  return { allowed: true };
};

// 测试webhook连接
router.post('/test', authenticateToken, async (req, res) => {
  try {
    const { webhook_url } = req.body;
    
    if (!webhook_url) {
      return res.status(400).json({ error: 'Webhook URL is required' });
    }

    const isConnected = await wechatService.testWebhookConnection(webhook_url);
    
    if (isConnected) {
      res.json({
        success: true,
        message: 'Webhook connection test successful'
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Webhook connection test failed'
      });
    }
  } catch (error) {
    console.error('Test webhook error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 发送测试消息
router.post('/send-test', authenticateToken, async (req, res) => {
  try {
    const quota = checkWebhookQuota(req.user.id);
    if (!quota.allowed) {
      return res.status(429).json({ error: 'Webhook quota exceeded' });
    }
    const success = await wechatService.sendTextMessage(
      req.user.id,
      '🔧 这是一条测试消息\n\n健康管理系统运行正常！',
      { ignoreEnabled: true }
    );

    if (success) {
      res.json({
        success: true,
        message: 'Test message sent successfully'
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Failed to send test message'
      });
    }
  } catch (error) {
    console.error('Send test message error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 手动发送健康提醒
router.post('/send-reminder', authenticateToken, async (req, res) => {
  try {
    const quota = checkWebhookQuota(req.user.id);
    if (!quota.allowed) {
      return res.status(429).json({ error: 'Webhook quota exceeded' });
    }
    const schema = Joi.object({
      reminder_type: Joi.string().valid('health_record', 'meal', 'sleep', 'biochemical_test', 'custom').required(),
      custom_message: Joi.string().optional()
    });

    const { error, value } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const { reminder_type, custom_message } = value;
    
    const success = await wechatService.sendHealthReminder(
      req.user.id,
      reminder_type,
      custom_message
    );

    if (success) {
      res.json({
        success: true,
        message: 'Health reminder sent successfully'
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Failed to send health reminder'
      });
    }
  } catch (error) {
    console.error('Send health reminder error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 发送AI分析结果
router.post('/send-analysis', authenticateToken, async (req, res) => {
  try {
    const quota = checkWebhookQuota(req.user.id);
    if (!quota.allowed) {
      return res.status(429).json({ error: 'Webhook quota exceeded' });
    }
    const schema = Joi.object({
      analysis_type: Joi.string().required(),
      data_summary: Joi.string().required(),
      ai_suggestions: Joi.string().required()
    });

    const { error, value } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const success = await wechatService.sendAIAnalysis(req.user.id, value);

    if (success) {
      res.json({
        success: true,
        message: 'AI analysis sent successfully'
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Failed to send AI analysis'
      });
    }
  } catch (error) {
    console.error('Send AI analysis error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 发送健康统计数据
router.post('/send-stats', authenticateToken, async (req, res) => {
  try {
    const quota = checkWebhookQuota(req.user.id);
    if (!quota.allowed) {
      return res.status(429).json({ error: 'Webhook quota exceeded' });
    }
    const schema = Joi.object({
      period: Joi.string().required(),
      healthStats: Joi.object().optional(),
      sleepStats: Joi.object().optional(),
      mealStats: Joi.object().optional()
    });

    const { error, value } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const success = await wechatService.sendHealthStats(req.user.id, value);

    if (success) {
      res.json({
        success: true,
        message: 'Health stats sent successfully'
      });
    } else {
      res.status(400).json({
        success: false,
        message: 'Failed to send health stats'
      });
    }
  } catch (error) {
    console.error('Send health stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取webhook配置状态
router.get('/status', authenticateToken, async (req, res) => {
  try {
    const config = await SystemConfig.findOne({
      where: {
        user_id: req.user.id,
        config_key: 'wechat_webhook_url'
      }
    });

    const isConfigured = config && config.config_value;
    
    res.json({
      configured: !!isConfigured,
      webhook_url: isConfigured ? config.config_value : null,
      status: isConfigured ? 'active' : 'not_configured'
    });
  } catch (error) {
    console.error('Get webhook status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
