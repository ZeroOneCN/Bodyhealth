const cron = require('node-cron');
const { ReminderSetting, User, HealthRecord, SleepRecord, MealRecord, SystemConfig } = require('../models');
const wechatService = require('./wechatService');
const { Op } = require('sequelize');

const utc8Now = () => new Date(Date.now() + 8 * 60 * 60 * 1000);
const utc8Date = (d) => d.toISOString().slice(0, 10);
const utc8TimeHM = (d) => d.toISOString().slice(11, 16);
const weeklyReportCronDefault = process.env.WEEKLY_REPORT_CRON || '0 20 * * 0';
const systemConfigUserId = 0;

class SchedulerService {
  constructor() {
    this.scheduledTasks = new Map();
    this.isInitialized = false;
  }

  async getWeeklyReportCron() {
    const config = await SystemConfig.findOne({
      where: {
        user_id: systemConfigUserId,
        config_key: 'weekly_report_cron'
      }
    });
    const value = config?.config_value;
    return typeof value === 'string' && value.length > 0 ? value : weeklyReportCronDefault;
  }

  /**
   * 初始化定时任务调度器
   */
  async initialize() {
    if (this.isInitialized) {
      console.log('Scheduler already initialized');
      return;
    }

    try {
      console.log('Initializing scheduler service...');
      
      // 每分钟检查一次提醒任务
      cron.schedule('* * * * *', async () => {
        await this.checkAndSendReminders();
      });

      // 每天凌晨1点清理过期的任务
      cron.schedule('0 1 * * *', async () => {
        await this.cleanupExpiredTasks();
      });

      // 每周日晚上8点发送周报
      const weeklyCron = await this.getWeeklyReportCron();
      cron.schedule(weeklyCron, async () => {
        await this.sendWeeklyReports();
      });

      this.isInitialized = true;
      console.log('调度程序服务已成功初始化');
    } catch (error) {
      console.error('初始化调度程序服务失败:', error);
    }
  }

  /**
   * 检查并发送提醒
   */
  async checkAndSendReminders() {
    try {
      const now = utc8Now();
      const currentTime = utc8TimeHM(now);
      const currentDay = now.getUTCDay();
      const currentDate = utc8Date(now);

      // 获取所有启用的提醒设置
      const reminders = await ReminderSetting.findAll({
        where: {
          is_enabled: true,
          reminder_time: currentTime
        },
        include: [{
          model: User,
          as: 'user',
          attributes: ['id', 'username', 'email']
        }]
      });

      for (const reminder of reminders) {
        try {
          // 如果设置了按周几提醒，且当前周几不在设置中，则跳过
          if (reminder.days_of_week && typeof reminder.days_of_week === 'string') {
            const days = reminder.days_of_week
              .split(',')
              .map(s => parseInt(s, 10))
              .filter(n => Number.isInteger(n) && n >= 0 && n <= 6);
            if (days.length > 0 && !days.includes(currentDay)) {
              continue;
            }
          }
          // 检查频率设置
          if (await this.shouldSendReminder(reminder, currentDate)) {
            await this.sendReminderNotification(reminder);
            await this.recordReminderSent(reminder.id, currentDate);
          }
        } catch (error) {
          console.error(`处理提醒 ${reminder.id} 时出错:`, error);
        }
      }
    } catch (error) {
      console.error('检查提醒错误:', error);
    }
  }

  /**
   * 判断是否应该发送提醒
   * @param {Object} reminder 提醒设置
   * @param {string} currentDate 当前日期
   * @returns {boolean} 是否应该发送
   */
  async shouldSendReminder(reminder, currentDate) {
    try {
      // 如果频率为1天，每天都发送
      if (reminder.frequency_days === 1) {
        return true;
      }

      // 检查上次发送时间
      const lastSentKey = `reminder_${reminder.id}_last_sent`;
      const lastSentDate = this.getLastSentDate(lastSentKey);

      if (!lastSentDate) {
        return true; // 从未发送过
      }

      const daysDiff = Math.floor((new Date(currentDate) - new Date(lastSentDate)) / (1000 * 60 * 60 * 24));
      return daysDiff >= reminder.frequency_days;
    } catch (error) {
      console.error('判断是否应该发送提醒时出错:', error);
      return false;
    }
  }

  /**
   * 发送提醒通知
   * @param {Object} reminder 提醒设置
   */
  async sendReminderNotification(reminder) {
    try {
      const userId = reminder.user_id;
      const reminderType = reminder.reminder_type;
      const customMessage = reminder.message_template;

      const success = await wechatService.sendHealthReminder(
        userId,
        reminderType,
        customMessage
      );

      if (success) {
        console.log(`成功发送提醒给用户 ${userId}, 类型: ${reminderType}`);
      } else {
        console.error(`发送提醒给用户 ${userId}, 类型: ${reminderType} 失败`);
      }
    } catch (error) {
      console.error('发送提醒通知时出错:', error);
    }
  }

  /**
   * 记录提醒已发送
   * @param {number} reminderId 提醒ID
   * @param {string} date 日期
   */
  recordReminderSent(reminderId, date) {
    const key = `reminder_${reminderId}_last_sent`;
    this.setLastSentDate(key, date);
  }

  /**
   * 获取上次发送日期
   * @param {string} key 键名
   * @returns {string|null} 上次发送日期
   */
  getLastSentDate(key) {
    // 这里可以使用Redis或数据库存储，简单起见使用内存
    return this.scheduledTasks.get(key);
  }

  /**
   * 设置上次发送日期
   * @param {string} key 键名
   * @param {string} date 日期
   */
  setLastSentDate(key, date) {
    this.scheduledTasks.set(key, date);
  }

  /**
   * 清理过期的任务记录
   */
  async cleanupExpiredTasks() {
    try {
      console.log('清理过期任务记录...');
      
      const thirtyDaysAgo = utc8Now();
      thirtyDaysAgo.setUTCDate(thirtyDaysAgo.getUTCDate() - 30);
      const cutoffDate = utc8Date(thirtyDaysAgo);

      // 清理30天前的记录
      for (const [key, date] of this.scheduledTasks.entries()) {
        if (date < cutoffDate) {
          this.scheduledTasks.delete(key);
        }
      }

      console.log('过期任务记录清理成功');
    } catch (error) {
      console.error('清理过期任务记录时出错:', error);
    }
  }

  /**
   * 发送周报
   */
  async sendWeeklyReports() {
    try {
      console.log('发送周报...');

      // 获取所有用户
      const users = await User.findAll({
        attributes: ['id', 'username', 'email']
      });

      for (const user of users) {
        try {
          await this.sendUserWeeklyReport(user.id);
        } catch (error) {
          console.error(`发送用户 ${user.id} 周报时出错:`, error);
        }
      }

      console.log('周报发送成功');
    } catch (error) {
      console.error('发送周报时出错:', error);
    }
  }

  /**
   * 发送用户周报
   * @param {number} userId 用户ID
   */
  async sendUserWeeklyReport(userId) {
    try {
      const endDate = utc8Now();
      const startDate = utc8Now();
      startDate.setUTCDate(endDate.getUTCDate() - 7);
      const startDateStr = utc8Date(startDate);
      const endDateStr = utc8Date(endDate);

      // 获取一周内的数据
      const [healthRecords, sleepRecords, mealRecords] = await Promise.all([
        HealthRecord.findAll({
          where: {
            user_id: userId,
            record_date: {
              [Op.between]: [startDateStr, endDateStr]
            }
          }
        }),
        SleepRecord.findAll({
          where: {
            user_id: userId,
            sleep_date: {
              [Op.between]: [startDateStr, endDateStr]
            }
          }
        }),
        MealRecord.findAll({
          where: {
            user_id: userId,
            meal_date: {
              [Op.between]: [startDateStr, endDateStr]
            }
          }
        })
      ]);

      // 计算统计数据
      const statsData = {
        period: '本周',
        healthStats: this.calculateHealthStats(healthRecords),
        sleepStats: this.calculateSleepStats(sleepRecords),
        mealStats: this.calculateMealStats(mealRecords)
      };

      // 发送周报
      await wechatService.sendHealthStats(userId, statsData);
    } catch (error) {
      console.error(`发送用户 ${userId} 周报时出错:`, error);
    }
  }

  /**
   * 计算健康数据统计
   * @param {Array} records 健康记录
   * @returns {Object} 统计数据
   */
  calculateHealthStats(records) {
    if (records.length === 0) return null;

    const validWeights = records.filter(r => r.weight).map(r => parseFloat(r.weight));
    const validSystolic = records.filter(r => r.systolic_pressure).map(r => parseFloat(r.systolic_pressure));
    const validDiastolic = records.filter(r => r.diastolic_pressure).map(r => parseFloat(r.diastolic_pressure));
    const validHeartRates = records.filter(r => r.heart_rate).map(r => parseFloat(r.heart_rate));

    return {
      averageWeight: validWeights.length > 0 ? (validWeights.reduce((a, b) => a + b, 0) / validWeights.length).toFixed(1) : null,
      averageSystolic: validSystolic.length > 0 ? (validSystolic.reduce((a, b) => a + b, 0) / validSystolic.length).toFixed(0) : null,
      averageDiastolic: validDiastolic.length > 0 ? (validDiastolic.reduce((a, b) => a + b, 0) / validDiastolic.length).toFixed(0) : null,
      averageHeartRate: validHeartRates.length > 0 ? (validHeartRates.reduce((a, b) => a + b, 0) / validHeartRates.length).toFixed(0) : null,
      totalRecords: records.length
    };
  }

  /**
   * 计算睡眠数据统计
   * @param {Array} records 睡眠记录
   * @returns {Object} 统计数据
   */
  calculateSleepStats(records) {
    if (records.length === 0) return null;

    const validDurations = records.filter(r => r.sleep_duration).map(r => parseFloat(r.sleep_duration));

    return {
      averageSleepDuration: validDurations.length > 0 ? (validDurations.reduce((a, b) => a + b, 0) / validDurations.length).toFixed(1) : null,
      totalRecords: records.length
    };
  }

  /**
   * 计算用餐数据统计
   * @param {Array} records 用餐记录
   * @returns {Object} 统计数据
   */
  calculateMealStats(records) {
    if (records.length === 0) return null;

    const validCalories = records.filter(r => r.calories).map(r => parseFloat(r.calories));
    const totalCalories = validCalories.reduce((a, b) => a + b, 0);
    const uniqueDays = [...new Set(records.map(r => r.meal_date.toDateString()))];

    return {
      averageCaloriesPerDay: uniqueDays.length > 0 ? (totalCalories / uniqueDays.length).toFixed(0) : null,
      totalRecords: records.length,
      totalCalories
    };
  }

  /**
   * 停止所有定时任务
   */
  stop() {
    console.log('停止调度程序服务...');
    cron.getTasks().forEach(task => task.stop());
    this.scheduledTasks.clear();
    this.isInitialized = false;
    console.log('调度程序服务已停止');
  }

  /**
   * 获取调度器状态
   * @returns {Object} 状态信息
   */
  getStatus() {
    return {
      initialized: this.isInitialized,
      activeTasks: this.scheduledTasks.size,
      cronTasks: cron.getTasks().size
    };
  }
}

module.exports = new SchedulerService();
