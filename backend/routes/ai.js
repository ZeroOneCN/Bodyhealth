const express = require('express');
const Joi = require('joi');
const { AIAnalysis, AIUsage, HealthRecord, SleepRecord, MealRecord, BiochemicalTest, User, SystemConfig } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const deepseekService = require('../services/deepseekService');
const { Op } = require('sequelize');
const moment = require('moment');

const router = express.Router();
const systemConfigUserId = 0;
const aiDailyLimit = Number.parseInt(process.env.AI_DAILY_LIMIT || '20', 10);
const aiNutritionDailyLimit = Number.parseInt(process.env.AI_NUTRITION_DAILY_LIMIT || process.env.AI_DAILY_LIMIT || '20', 10);

const getDateKey = () => new Date().toISOString().slice(0, 10);

// 从数据库获取今日使用量
const getTodayUsage = async (userId, type) => {
  const today = getDateKey();
  const record = await AIUsage.findOne({
    where: {
      user_id: userId,
      usage_type: type,
      usage_date: today
    }
  });
  return record ? record.count : 0;
};

// 消费配额（使用数据库存储）
const consumeDailyQuota = async (userId, type, limit) => {
  if (!Number.isFinite(limit) || limit <= 0) return { allowed: true };
  
  const today = getDateKey();
  const currentUsage = await getTodayUsage(userId, type);
  
  if (currentUsage >= limit) {
    return { allowed: false, limit };
  }
  
  // 更新或创建使用记录
  const [record, created] = await AIUsage.findOrCreate({
    where: {
      user_id: userId,
      usage_type: type,
      usage_date: today
    },
    defaults: {
      user_id: userId,
      usage_type: type,
      usage_date: today,
      count: 1
    }
  });
  
  if (!created) {
    await record.increment('count');
  }
  
  return { allowed: true, remaining: limit - currentUsage - 1 };
};

const getAiQuotaConfig = async () => {
  const configs = await SystemConfig.findAll({
    where: {
      user_id: systemConfigUserId,
      config_key: ['ai_daily_limit', 'ai_nutrition_daily_limit']
    }
  });
  const map = configs.reduce((acc, item) => {
    acc[item.config_key] = item.config_value;
    return acc;
  }, {});
  const daily = Number.parseInt(map.ai_daily_limit || aiDailyLimit, 10);
  const nutrition = Number.parseInt(map.ai_nutrition_daily_limit || daily || aiNutritionDailyLimit, 10);
  return {
    daily: Number.isFinite(daily) ? daily : aiDailyLimit,
    nutrition: Number.isFinite(nutrition) ? nutrition : aiNutritionDailyLimit
  };
};

// 分析请求验证schema
const analysisSchema = Joi.object({
  analysis_type: Joi.string().valid('daily', 'weekly', 'monthly', 'custom').default('daily'),
  start_date: Joi.date().optional(),
  end_date: Joi.date().optional(),
  days: Joi.number().integer().min(1).max(365).default(7),
  test_types: Joi.array().items(Joi.string()).optional(),
  include_health: Joi.boolean().default(true),
  include_sleep: Joi.boolean().default(true),
  include_meal: Joi.boolean().default(true),
  include_biochemical: Joi.boolean().default(true)
});

// 请求AI分析
router.post('/analyze', authenticateToken, async (req, res) => {
  try {
    const quotaConfig = await getAiQuotaConfig();
    const quota = await consumeDailyQuota(req.user.id, 'analysis', quotaConfig.daily);
    if (!quota.allowed) {
      return res.status(429).json({ error: 'AI quota exceeded', limit: quota.limit });
    }
    const { error, value } = analysisSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const {
      analysis_type,
      start_date,
      end_date,
      days,
      test_types,
      include_health,
      include_sleep,
      include_meal,
      include_biochemical
    } = value;
    
    // 确定分析时间范围
    let startDate, endDate;
    if (start_date && end_date) {
      startDate = moment(start_date);
      endDate = moment(end_date);
    } else {
      endDate = moment();
      startDate = moment().subtract(days, 'days');
    }

    // 获取用户信息
    const user = await User.findByPk(req.user.id);
    const userAge = user.birth_date ? moment().diff(moment(user.birth_date), 'years') : null;

    // 收集健康数据
    const whereClause = {
      user_id: req.user.id,
      [Op.or]: [
        {
          record_date: {
            [Op.between]: [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')]
          }
        },
        {
          sleep_date: {
            [Op.between]: [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')]
          }
        },
        {
          meal_date: {
            [Op.between]: [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')]
          }
        },
        {
          test_date: {
            [Op.between]: [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')]
          }
        }
      ]
    };

    const [healthRecords, sleepRecords, mealRecords, biochemicalTests] = await Promise.all([
      include_health
        ? HealthRecord.findAll({
            where: {
              user_id: req.user.id,
              record_date: {
                [Op.between]: [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')]
              }
            },
            order: [['record_date', 'DESC']]
          })
        : [],
      include_sleep
        ? SleepRecord.findAll({
            where: {
              user_id: req.user.id,
              sleep_date: {
                [Op.between]: [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')]
              }
            },
            order: [['sleep_date', 'DESC']]
          })
        : [],
      include_meal
        ? MealRecord.findAll({
            where: {
              user_id: req.user.id,
              meal_date: {
                [Op.between]: [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')]
              }
            },
            order: [['meal_date', 'DESC']]
          })
        : [],
      include_biochemical
        ? BiochemicalTest.findAll({
            where: {
              user_id: req.user.id,
              test_date: {
                [Op.between]: [startDate.format('YYYY-MM-DD'), endDate.format('YYYY-MM-DD')]
              },
              ...(Array.isArray(test_types) && test_types.length > 0
                ? { test_type: { [Op.in]: test_types } }
                : {})
            },
            order: [['test_date', 'DESC']]
          })
        : []
    ]);

    // 构建分析数据
    const healthData = {
      userInfo: {
        name: user.name,
        gender: user.gender,
        age: userAge,
        height: user.height
      },
      healthRecords: healthRecords.map(record => record.toJSON()),
      sleepRecords: sleepRecords.map(record => record.toJSON()),
      mealRecords: mealRecords.map(record => record.toJSON()),
      biochemicalTests: biochemicalTests.map(test => test.toJSON()),
      timeRange: `${startDate.format('YYYY-MM-DD')} 至 ${endDate.format('YYYY-MM-DD')}`
    };

    // 生成数据摘要
    const dataSummary = generateDataSummary(healthData);

    // 调用DeepSeek API进行分析
    const analysisResult = await deepseekService.analyzeHealthData(req.user.id, healthData);

    if (!analysisResult.success) {
      return res.status(500).json({ 
        error: 'AI analysis failed', 
        details: analysisResult.error 
      });
    }

    // 保存分析结果
    const aiAnalysis = await AIAnalysis.create({
      user_id: req.user.id,
      analysis_date: moment().format('YYYY-MM-DD'),
      data_summary: dataSummary,
      ai_suggestions: analysisResult.analysis,
      analysis_type
    });

    res.json({
      message: 'Analysis completed successfully',
      analysis: {
        id: aiAnalysis.id,
        analysis_date: aiAnalysis.analysis_date,
        analysis_type: aiAnalysis.analysis_type,
        data_summary: aiAnalysis.data_summary,
        ai_suggestions: aiAnalysis.ai_suggestions,
        // 结构化输出（若模型已按JSON返回）
        summary: analysisResult.parsed?.summary,
        suggestions: analysisResult.parsed?.suggestions,
        risks: analysisResult.parsed?.risks,
        preventive_measures: analysisResult.parsed?.preventiveMeasures,
        health_score: analysisResult.parsed?.healthScore,
        data_range: {
          start_date: startDate.format('YYYY-MM-DD'),
          end_date: endDate.format('YYYY-MM-DD')
        },
        data_counts: {
          health_records: healthRecords.length,
          sleep_records: sleepRecords.length,
          meal_records: mealRecords.length,
          biochemical_tests: biochemicalTests.length
        }
      }
    });
  } catch (error) {
    console.error('AI analysis error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取AI分析历史
router.get('/history', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const { count, rows } = await AIAnalysis.findAndCountAll({
      where: { user_id: req.user.id },
      order: [['analysis_date', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      analyses: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get AI analysis history error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取单个AI分析
router.get('/analysis/:id', authenticateToken, async (req, res) => {
  try {
    const analysis = await AIAnalysis.findOne({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (!analysis) {
      return res.status(404).json({ error: 'Analysis not found' });
    }

    res.json({ analysis });
  } catch (error) {
    console.error('Get AI analysis error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 删除AI分析
router.delete('/analysis/:id', authenticateToken, async (req, res) => {
  try {
    const deletedRows = await AIAnalysis.destroy({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (deletedRows === 0) {
      return res.status(404).json({ error: 'Analysis not found' });
    }

    res.json({ message: 'Analysis deleted successfully' });
  } catch (error) {
    console.error('Delete AI analysis error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 食物营养分析
router.post('/nutrition', authenticateToken, async (req, res) => {
  try {
    const quotaConfig = await getAiQuotaConfig();
    const quota = await consumeDailyQuota(req.user.id, 'nutrition', quotaConfig.nutrition);
    if (!quota.allowed) {
      return res.status(429).json({ error: 'AI quota exceeded', limit: quota.limit });
    }
    const schema = Joi.object({ food_name: Joi.string().min(1).required() });
    const { error, value } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const result = await deepseekService.analyzeNutrition(req.user.id, value.food_name);
    if (!result.success) {
      return res.status(500).json({ error: result.error });
    }

    res.json({ nutrition: result.nutrition, raw: result.raw });
  } catch (error) {
    console.error('AI nutrition error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 生成数据摘要
function generateDataSummary(healthData) {
  const { healthRecords, sleepRecords, mealRecords, biochemicalTests } = healthData;
  
  const summary = {
    总记录数: {
      健康记录: healthRecords.length,
      睡眠记录: sleepRecords.length,
      饮食记录: mealRecords.length,
      生化检查: biochemicalTests.length
    }
  };

  // 健康数据统计
  if (healthRecords.length > 0) {
    const weights = healthRecords.filter(r => r.weight).map(r => parseFloat(r.weight));
    const systolicBP = healthRecords.filter(r => r.blood_pressure_systolic).map(r => r.blood_pressure_systolic);
    const diastolicBP = healthRecords.filter(r => r.blood_pressure_diastolic).map(r => r.blood_pressure_diastolic);
    
    if (weights.length > 0) {
      summary.体重统计 = {
        平均值: (weights.reduce((a, b) => a + b, 0) / weights.length).toFixed(2) + 'kg',
        最高值: Math.max(...weights) + 'kg',
        最低值: Math.min(...weights) + 'kg'
      };
    }
    
    if (systolicBP.length > 0 && diastolicBP.length > 0) {
      summary.血压统计 = {
        平均收缩压: Math.round(systolicBP.reduce((a, b) => a + b, 0) / systolicBP.length) + 'mmHg',
        平均舒张压: Math.round(diastolicBP.reduce((a, b) => a + b, 0) / diastolicBP.length) + 'mmHg'
      };
    }
  }

  // 睡眠统计
  if (sleepRecords.length > 0) {
    const durations = sleepRecords.filter(r => r.sleep_duration).map(r => parseFloat(r.sleep_duration));
    if (durations.length > 0) {
      summary.睡眠统计 = {
        平均睡眠时长: (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2) + '小时',
        最长睡眠: Math.max(...durations) + '小时',
        最短睡眠: Math.min(...durations) + '小时'
      };
    }
  }

  return JSON.stringify(summary, null, 2);
}

module.exports = router;
