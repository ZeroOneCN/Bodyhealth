const express = require('express');
const Joi = require('joi');
const { SleepRecord } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { Op } = require('sequelize');

const router = express.Router();

// 睡眠记录验证schema
const sleepRecordSchema = Joi.object({
  sleep_date: Joi.date().required(),
  bedtime: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  wake_time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  sleep_duration: Joi.number().min(0).max(24).optional(),
  sleep_quality: Joi.string().valid('excellent', 'good', 'fair', 'poor').default('fair'),
  deep_sleep: Joi.number().integer().min(0).max(1440).optional(),
  light_sleep: Joi.number().integer().min(0).max(1440).optional(),
  notes: Joi.string().allow(null).optional()
});

// 创建睡眠记录
router.post('/records', authenticateToken, async (req, res) => {
  try {
    const { error, value } = sleepRecordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const record = await SleepRecord.create({
      ...value,
      user_id: req.user.id
    });

    res.status(201).json({
      message: 'Sleep record created successfully',
      record
    });
  } catch (error) {
    console.error('Create sleep record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取睡眠记录列表
router.get('/records', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10, start_date, end_date } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = { user_id: req.user.id };
    
    if (start_date && end_date) {
      whereClause.sleep_date = {
        [Op.between]: [start_date, end_date]
      };
    }

    const { count, rows } = await SleepRecord.findAndCountAll({
      where: whereClause,
      order: [['sleep_date', 'DESC']],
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
    console.error('Get sleep records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取单个睡眠记录
router.get('/records/:id', authenticateToken, async (req, res) => {
  try {
    const record = await SleepRecord.findOne({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (!record) {
      return res.status(404).json({ error: 'Sleep record not found' });
    }

    res.json({ record });
  } catch (error) {
    console.error('Get sleep record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 更新睡眠记录
router.put('/records/:id', authenticateToken, async (req, res) => {
  try {
    const { error, value } = sleepRecordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const [updatedRows] = await SleepRecord.update(value, {
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (updatedRows === 0) {
      return res.status(404).json({ error: 'Sleep record not found' });
    }

    const updatedRecord = await SleepRecord.findByPk(req.params.id);
    res.json({
      message: 'Sleep record updated successfully',
      record: updatedRecord
    });
  } catch (error) {
    console.error('Update sleep record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 删除睡眠记录
router.delete('/records/:id', authenticateToken, async (req, res) => {
  try {
    const deletedRows = await SleepRecord.destroy({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (deletedRows === 0) {
      return res.status(404).json({ error: 'Sleep record not found' });
    }

    res.json({ message: 'Sleep record deleted successfully' });
  } catch (error) {
    console.error('Delete sleep record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取睡眠统计
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const records = await SleepRecord.findAll({
      where: {
        user_id: req.user.id,
        sleep_date: {
          [Op.gte]: startDate
        }
      },
      order: [['sleep_date', 'ASC']]
    });

    // 计算统计数据
    const stats = {
      totalRecords: records.length,
      averageSleepDuration: 0,
      sleepQualityDistribution: {
        excellent: 0,
        good: 0,
        fair: 0,
        poor: 0
      }
    };

    if (records.length > 0) {
      const validDurations = records.filter(r => r.sleep_duration).map(r => parseFloat(r.sleep_duration));
      
      if (validDurations.length > 0) {
        stats.averageSleepDuration = (validDurations.reduce((a, b) => a + b, 0) / validDurations.length).toFixed(2);
      }

      // 睡眠质量分布
      records.forEach(record => {
        if (record.sleep_quality) {
          stats.sleepQualityDistribution[record.sleep_quality]++;
        }
      });
    }

    res.json({ stats, records });
  } catch (error) {
    console.error('Get sleep stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
