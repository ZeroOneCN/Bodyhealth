const axios = require('axios');
const { Op } = require('sequelize');
const { SystemConfig } = require('../models');

const utc8Now = () => new Date(Date.now() + 8 * 60 * 60 * 1000);
const utc8DateTime = () => utc8Now().toISOString().replace('T', ' ').slice(0, 19);
const systemConfigUserId = 0;

class WechatService {
  constructor() {
    this.lastSentAt = new Map();
  }
  /**
   * 获取用户的微信webhook配置
   * @param {number} userId 用户ID
   * @returns {Object} 微信配置信息
   */
  async getWechatConfig(userId) {
    try {
      const config = await SystemConfig.findOne({
        where: {
          user_id: userId,
          config_key: 'wechat_webhook_url'
        }
      });

      if (!config || !config.config_value) {
        throw new Error('WeChat webhook URL not configured');
      }

      return {
        webhookUrl: config.config_value
      };
    } catch (error) {
      console.error('Get WeChat config error:', error);
      throw error;
    }
  }

  async getWebhookControls(userId) {
    const configs = await SystemConfig.findAll({
      where: {
        user_id: userId,
        config_key: { [Op.in]: ['wechat_webhook_enabled', 'wechat_webhook_events'] }
      }
    });
    const map = configs.reduce((acc, item) => {
      acc[item.config_key] = item.config_value;
      return acc;
    }, {});
    const enabledRaw = map.wechat_webhook_enabled;
    const enabled = enabledRaw === undefined ? true : String(enabledRaw).toLowerCase() === 'true';
    let events = null;
    const eventsRaw = map.wechat_webhook_events;
    if (typeof eventsRaw === 'string' && eventsRaw.length > 0) {
      try {
        events = JSON.parse(eventsRaw);
      } catch (_) {
        events = eventsRaw.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }
    return { enabled, events };
  }

  async canSendWebhook(userId, eventType, ignoreEnabled) {
    if (ignoreEnabled) return { allowed: true };
    const controls = await this.getWebhookControls(userId);
    if (!controls.enabled) return { allowed: false, reason: 'disabled' };
    if (eventType && Array.isArray(controls.events) && controls.events.length > 0) {
      if (!controls.events.includes(eventType)) {
        return { allowed: false, reason: 'event_not_allowed' };
      }
    }
    return { allowed: true };
  }

  async getWebhookMinIntervalSeconds() {
    const config = await SystemConfig.findOne({
      where: {
        user_id: systemConfigUserId,
        config_key: 'webhook_min_interval_seconds'
      }
    });
    const value = config?.config_value;
    const fromConfig = Number.parseInt(value, 10);
    if (Number.isFinite(fromConfig) && fromConfig >= 0) return fromConfig;
    const envValue = Number.parseInt(process.env.WEBHOOK_MIN_INTERVAL_SECONDS || '0', 10);
    return Number.isFinite(envValue) && envValue >= 0 ? envValue : 0;
  }

  /**
   * 发送文本消息到微信群
   * @param {number} userId 用户ID
   * @param {string} content 消息内容
   * @returns {boolean} 发送是否成功
   */
  async sendTextMessage(userId, content, options = {}) {
    try {
      const check = await this.canSendWebhook(userId, options.eventType, options.ignoreEnabled);
      if (!check.allowed) return false;
      const minInterval = await this.getWebhookMinIntervalSeconds();
      if (Number.isFinite(minInterval) && minInterval > 0) {
        const last = this.lastSentAt.get(userId);
        const now = Date.now();
        if (last && now - last < minInterval * 1000) {
          return false;
        }
        this.lastSentAt.set(userId, now);
      }
      const config = await this.getWechatConfig(userId);
      
      const payload = {
        msgtype: 'text',
        text: {
          content: content
        }
      };

      const response = await axios.post(config.webhookUrl, payload, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });

      if (response.data.errcode === 0) {
        console.log('WeChat message sent successfully');
        return true;
      } else {
        console.error('WeChat API error:', response.data);
        return false;
      }
    } catch (error) {
      console.error('Send WeChat message error:', error);
      return false;
    }
  }

  /**
   * 发送Markdown格式消息到微信群
   * @param {number} userId 用户ID
   * @param {string} content Markdown内容
   * @returns {boolean} 发送是否成功
   */
  async sendMarkdownMessage(userId, content, options = {}) {
    try {
      const check = await this.canSendWebhook(userId, options.eventType, options.ignoreEnabled);
      if (!check.allowed) return false;
      const minInterval = await this.getWebhookMinIntervalSeconds();
      if (Number.isFinite(minInterval) && minInterval > 0) {
        const last = this.lastSentAt.get(userId);
        const now = Date.now();
        if (last && now - last < minInterval * 1000) {
          return false;
        }
        this.lastSentAt.set(userId, now);
      }
      const config = await this.getWechatConfig(userId);
      
      const payload = {
        msgtype: 'markdown',
        markdown: {
          content: content
        }
      };

      const response = await axios.post(config.webhookUrl, payload, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });

      if (response.data.errcode === 0) {
        console.log('WeChat markdown message sent successfully');
        return true;
      } else {
        console.error('WeChat API error:', response.data);
        return false;
      }
    } catch (error) {
      console.error('Send WeChat markdown message error:', error);
      return false;
    }
  }

  /**
   * 发送健康数据提醒
   * @param {number} userId 用户ID
   * @param {string} reminderType 提醒类型
   * @param {string} customMessage 自定义消息
   * @returns {boolean} 发送是否成功
   */
  async sendHealthReminder(userId, reminderType, customMessage = '') {
    try {
      const reminderMessages = {
        health_record: '📊 健康数据记录提醒\n\n请记录今天的健康数据：\n• 体重\n• 血压\n• 心率\n• 体温\n• 血糖',
        meal: '🍽️ 用餐记录提醒\n\n请记录您的用餐信息：\n• 用餐时间\n• 食物描述\n• 卡路里摄入',
        sleep: '😴 睡眠记录提醒\n\n请记录您的睡眠信息：\n• 就寝时间\n• 起床时间\n• 睡眠质量',
        biochemical_test: '🧪 生化检查提醒\n\n请记录您的生化检查结果：\n• 检查项目\n• 检查数值\n• 参考范围',
        custom: customMessage || '⏰ 健康管理提醒\n\n请关注您的健康状况'
      };

      const message = reminderMessages[reminderType] || reminderMessages.custom;
      const fullMessage = `${message}\n\n⏰ 提醒时间：${utc8DateTime()}`;

      return await this.sendTextMessage(userId, fullMessage, { eventType: 'reminder_triggered' });
    } catch (error) {
      console.error('Send health reminder error:', error);
      return false;
    }
  }

  /**
   * 发送AI分析结果
   * @param {number} userId 用户ID
   * @param {Object} analysisData AI分析数据
   * @returns {boolean} 发送是否成功
   */
  async sendAIAnalysis(userId, analysisData) {
    try {
      const { analysis_type, data_summary, ai_suggestions } = analysisData;
      
      const markdownContent = `# 🤖 AI健康分析报告

## 📊 数据概览
${data_summary}

## 💡 AI建议
${ai_suggestions}

## 📅 分析类型
${analysis_type}

## ⏰ 生成时间
${utc8DateTime()}

---
*本分析仅供参考，如有健康问题请咨询专业医生*`;

      return await this.sendMarkdownMessage(userId, markdownContent, { eventType: 'ai_analysis_completed' });
    } catch (error) {
      console.error('Send AI analysis error:', error);
      return false;
    }
  }

  /**
   * 发送健康数据统计摘要
   * @param {number} userId 用户ID
   * @param {Object} statsData 统计数据
   * @returns {boolean} 发送是否成功
   */
  async sendHealthStats(userId, statsData) {
    try {
      const { period, healthStats, sleepStats, mealStats } = statsData;
      
      let content = `📈 **${period}健康数据统计**\n\n`;
      
      if (healthStats) {
        content += `**🏥 健康指标**\n`;
        content += `• 平均体重: ${healthStats.averageWeight || 'N/A'} kg\n`;
        content += `• 平均收缩压: ${healthStats.averageSystolic || 'N/A'} mmHg\n`;
        content += `• 平均舒张压: ${healthStats.averageDiastolic || 'N/A'} mmHg\n`;
        content += `• 平均心率: ${healthStats.averageHeartRate || 'N/A'} bpm\n\n`;
      }

      if (sleepStats) {
        content += `**😴 睡眠统计**\n`;
        content += `• 平均睡眠时长: ${sleepStats.averageSleepDuration || 'N/A'} 小时\n`;
        content += `• 记录天数: ${sleepStats.totalRecords || 0} 天\n\n`;
      }

      if (mealStats) {
        content += `**🍽️ 饮食统计**\n`;
        content += `• 平均每日卡路里: ${mealStats.averageCaloriesPerDay || 'N/A'} kcal\n`;
        content += `• 用餐记录数: ${mealStats.totalRecords || 0} 次\n\n`;
      }

      content += `⏰ 统计时间: ${utc8DateTime()}`;

      return await this.sendMarkdownMessage(userId, content, { eventType: 'reminder_triggered' });
    } catch (error) {
      console.error('Send health stats error:', error);
      return false;
    }
  }

  /**
   * 测试webhook连接
   * @param {string} webhookUrl webhook URL
   * @returns {boolean} 连接是否成功
   */
  async testWebhookConnection(webhookUrl) {
    try {
      const payload = {
        msgtype: 'text',
        text: {
          content: '🔧 健康管理系统连接测试\n\n如果您收到此消息，说明webhook配置成功！'
        }
      };

      const response = await axios.post(webhookUrl, payload, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });

      return response.data.errcode === 0;
    } catch (error) {
      console.error('Test webhook connection error:', error);
      return false;
    }
  }
}

module.exports = new WechatService();
