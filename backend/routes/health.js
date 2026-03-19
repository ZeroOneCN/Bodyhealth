const express = require('express');
const Joi = require('joi');
const { HealthRecord, SystemConfig } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { Op } = require('sequelize');
const wechatService = require('../services/wechatService');

const router = express.Router();

const thresholdKeys = [
  'threshold_bp_systolic_low',
  'threshold_bp_systolic_high',
  'threshold_bp_diastolic_low',
  'threshold_bp_diastolic_high',
  'threshold_blood_sugar_low',
  'threshold_blood_sugar_high',
  'threshold_weight_change_pct'
];
const systemConfigUserId = 0;

const toNumber = (value) => {
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
};

const getEnvNumber = (key, fallback) => {
  const raw = process.env[key];
  const n = toNumber(raw);
  return n === null ? fallback : n;
};

const getThresholds = async () => {
  const configs = await SystemConfig.findAll({
    where: {
      user_id: systemConfigUserId,
      config_key: { [Op.in]: thresholdKeys }
    }
  });
  const map = configs.reduce((acc, item) => {
    acc[item.config_key] = item.config_value;
    return acc;
  }, {});
  const getVal = (key, fallback) => {
    const v = map[key];
    const n = toNumber(v);
    return n === null ? fallback : n;
  };
  return {
    systolicLow: getVal('threshold_bp_systolic_low', getEnvNumber('THRESHOLD_BP_SYSTOLIC_LOW', 90)),
    systolicHigh: getVal('threshold_bp_systolic_high', getEnvNumber('THRESHOLD_BP_SYSTOLIC_HIGH', 140)),
    diastolicLow: getVal('threshold_bp_diastolic_low', getEnvNumber('THRESHOLD_BP_DIASTOLIC_LOW', 60)),
    diastolicHigh: getVal('threshold_bp_diastolic_high', getEnvNumber('THRESHOLD_BP_DIASTOLIC_HIGH', 90)),
    bloodSugarLow: getVal('threshold_blood_sugar_low', getEnvNumber('THRESHOLD_BLOOD_SUGAR_LOW', 3.9)),
    bloodSugarHigh: getVal('threshold_blood_sugar_high', getEnvNumber('THRESHOLD_BLOOD_SUGAR_HIGH', 6.1)),
    weightChangePct: getVal('threshold_weight_change_pct', getEnvNumber('THRESHOLD_WEIGHT_CHANGE_PCT', 5))
  };
};

const buildAlerts = (record, prevRecord, thresholds) => {
  const alerts = [];
  const s = record.blood_pressure_systolic;
  const d = record.blood_pressure_diastolic;
  const sugar = record.blood_sugar;
  const weight = record.weight;
  if (s !== null && s !== undefined) {
    if (s < thresholds.systolicLow) alerts.push(`收缩压偏低(${s})`);
    if (s > thresholds.systolicHigh) alerts.push(`收缩压偏高(${s})`);
  }
  if (d !== null && d !== undefined) {
    if (d < thresholds.diastolicLow) alerts.push(`舒张压偏低(${d})`);
    if (d > thresholds.diastolicHigh) alerts.push(`舒张压偏高(${d})`);
  }
  if (sugar !== null && sugar !== undefined) {
    if (sugar < thresholds.bloodSugarLow) alerts.push(`血糖偏低(${sugar})`);
    if (sugar > thresholds.bloodSugarHigh) alerts.push(`血糖偏高(${sugar})`);
  }
  if (weight !== null && weight !== undefined && prevRecord?.weight) {
    const prev = toNumber(prevRecord.weight);
    const curr = toNumber(weight);
    if (prev !== null && curr !== null && prev > 0) {
      const pct = ((curr - prev) / prev) * 100;
      if (Math.abs(pct) >= thresholds.weightChangePct) {
        const dir = pct > 0 ? '上升' : '下降';
        alerts.push(`体重${dir}${Math.abs(pct).toFixed(1)}%`);
      }
    }
  }
  return alerts;
};

const notifyAlerts = async (userId, record, alerts) => {
  if (!alerts || alerts.length === 0) return;
  const date = record.record_date || record.recordDate || '';
  const content = `⚠️ 健康异常提醒\n\n日期：${date}\n异常：${alerts.join('、')}`;
  await wechatService.sendTextMessage(userId, content, { eventType: 'abnormal_data_detected' });
};

// 健康记录验证schema
const healthRecordSchema = Joi.object({
  record_date: Joi.date().required(),
  weight: Joi.number().min(0).max(999.99).optional(),
  height: Joi.number().min(0).max(300).optional(),
  waist_circumference: Joi.number().min(0).max(300).optional(),
  hip_circumference: Joi.number().min(0).max(300).optional(),
  body_fat_percentage: Joi.number().min(0).max(100).optional(),
  blood_pressure_systolic: Joi.number().integer().min(0).max(300).optional(),
  blood_pressure_diastolic: Joi.number().integer().min(0).max(200).optional(),
  heart_rate: Joi.number().integer().min(0).max(300).optional(),
  body_temperature: Joi.number().min(30).max(45).optional(),
  blood_sugar: Joi.number().min(0).max(50).optional(),
  notes: Joi.string().allow(null).optional()
});

// 查询参数验证schema
const querySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  start_date: Joi.date().iso().optional(),
  end_date: Joi.date().iso().optional()
});

// 创建健康记录
router.post('/records', authenticateToken, async (req, res) => {
  try {
    const { error, value } = healthRecordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const record = await HealthRecord.create({
      ...value,
      user_id: req.user.id
    });
    const thresholds = await getThresholds();
    const prevRecord = await HealthRecord.findOne({
      where: {
        user_id: req.user.id,
        record_date: { [Op.lt]: value.record_date }
      },
      order: [['record_date', 'DESC']]
    });
    const alerts = buildAlerts(record, prevRecord, thresholds);
    await notifyAlerts(req.user.id, record, alerts);

    res.status(201).json({
      message: 'Health record created successfully',
      record,
      alerts
    });
  } catch (error) {
    console.error('Create health record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取健康记录列表
router.get('/records', authenticateToken, async (req, res) => {
  try {
    const { error, value } = querySchema.validate(req.query);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }
    
    const { page, limit, start_date, end_date } = value;
    const offset = (page - 1) * limit;

    const whereClause = { user_id: req.user.id };
    
    if (start_date && end_date) {
      whereClause.record_date = {
        [Op.between]: [start_date, end_date]
      };
    }

    const { count, rows } = await HealthRecord.findAndCountAll({
      where: whereClause,
      order: [['record_date', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      records: rows,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get health records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取单个健康记录
router.get('/records/:id', authenticateToken, async (req, res) => {
  try {
    const record = await HealthRecord.findOne({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (!record) {
      return res.status(404).json({ error: 'Health record not found' });
    }

    res.json({ record });
  } catch (error) {
    console.error('Get health record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 更新健康记录
router.put('/records/:id', authenticateToken, async (req, res) => {
  try {
    const { error, value } = healthRecordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const [updatedRows] = await HealthRecord.update(value, {
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (updatedRows === 0) {
      return res.status(404).json({ error: 'Health record not found' });
    }

    const updatedRecord = await HealthRecord.findByPk(req.params.id);
    const thresholds = await getThresholds();
    const prevRecord = await HealthRecord.findOne({
      where: {
        user_id: req.user.id,
        record_date: { [Op.lt]: updatedRecord.record_date }
      },
      order: [['record_date', 'DESC']]
    });
    const alerts = buildAlerts(updatedRecord, prevRecord, thresholds);
    await notifyAlerts(req.user.id, updatedRecord, alerts);
    res.json({
      message: 'Health record updated successfully',
      record: updatedRecord,
      alerts
    });
  } catch (error) {
    console.error('Update health record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 删除健康记录
router.delete('/records/:id', authenticateToken, async (req, res) => {
  try {
    const deletedRows = await HealthRecord.destroy({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (deletedRows === 0) {
      return res.status(404).json({ error: 'Health record not found' });
    }

    res.json({ message: 'Health record deleted successfully' });
  } catch (error) {
    console.error('Delete health record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取健康数据统计
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const records = await HealthRecord.findAll({
      where: {
        user_id: req.user.id,
        record_date: {
          [Op.gte]: startDate
        }
      },
      order: [['record_date', 'ASC']]
    });

    // 计算统计数据
    const stats = {
      totalRecords: records.length,
      averageWeight: 0,
      averageBloodPressure: { systolic: 0, diastolic: 0 },
      averageHeartRate: 0,
      averageBodyTemperature: 0,
      averageBloodSugar: 0
    };

    if (records.length > 0) {
      const validWeights = records.filter(r => r.weight).map(r => parseFloat(r.weight));
      const validSystolic = records.filter(r => r.blood_pressure_systolic).map(r => r.blood_pressure_systolic);
      const validDiastolic = records.filter(r => r.blood_pressure_diastolic).map(r => r.blood_pressure_diastolic);
      const validHeartRates = records.filter(r => r.heart_rate).map(r => r.heart_rate);
      const validTemperatures = records.filter(r => r.body_temperature).map(r => parseFloat(r.body_temperature));
      const validBloodSugars = records.filter(r => r.blood_sugar).map(r => parseFloat(r.blood_sugar));

      if (validWeights.length > 0) {
        stats.averageWeight = (validWeights.reduce((a, b) => a + b, 0) / validWeights.length).toFixed(2);
      }
      if (validSystolic.length > 0) {
        stats.averageBloodPressure.systolic = Math.round(validSystolic.reduce((a, b) => a + b, 0) / validSystolic.length);
      }
      if (validDiastolic.length > 0) {
        stats.averageBloodPressure.diastolic = Math.round(validDiastolic.reduce((a, b) => a + b, 0) / validDiastolic.length);
      }
      if (validHeartRates.length > 0) {
        stats.averageHeartRate = Math.round(validHeartRates.reduce((a, b) => a + b, 0) / validHeartRates.length);
      }
      if (validTemperatures.length > 0) {
        stats.averageBodyTemperature = (validTemperatures.reduce((a, b) => a + b, 0) / validTemperatures.length).toFixed(2);
      }
      if (validBloodSugars.length > 0) {
        stats.averageBloodSugar = (validBloodSugars.reduce((a, b) => a + b, 0) / validBloodSugars.length).toFixed(2);
      }
    }

    res.json({ stats, records });
  } catch (error) {
    console.error('Get health stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
