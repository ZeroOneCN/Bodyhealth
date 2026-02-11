const express = require('express');
const Joi = require('joi');
const { MealRecord } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { Op } = require('sequelize');

const router = express.Router();

// 用餐记录验证schema
const mealRecordSchema = Joi.object({
  meal_date: Joi.date().required(),
  meal_type: Joi.string().valid('breakfast', 'lunch', 'dinner', 'snack').required(),
  meal_time: Joi.string().pattern(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  food_description: Joi.string().required(),
  calories: Joi.number().min(0).optional(),
  protein: Joi.number().min(0).optional(),
  carbohydrates: Joi.number().min(0).optional(),
  fat: Joi.number().min(0).optional(),
  notes: Joi.string().allow(null).optional()
});

// 创建用餐记录
router.post('/records', authenticateToken, async (req, res) => {
  try {
    const { error, value } = mealRecordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const record = await MealRecord.create({
      ...value,
      user_id: req.user.id
    });

    res.status(201).json({
      message: 'Meal record created successfully',
      record
    });
  } catch (error) {
    console.error('Create meal record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取用餐记录列表
router.get('/records', authenticateToken, async (req, res) => {
  try {
    const { page = 1, limit = 10, start_date, end_date, meal_type } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = { user_id: req.user.id };
    
    if (start_date && end_date) {
      whereClause.meal_date = {
        [Op.between]: [start_date, end_date]
      };
    }

    if (meal_type) {
      whereClause.meal_type = meal_type;
    }

    const { count, rows } = await MealRecord.findAndCountAll({
      where: whereClause,
      order: [['meal_date', 'DESC'], ['meal_time', 'ASC']],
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
    console.error('Get meal records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取单个用餐记录
router.get('/records/:id', authenticateToken, async (req, res) => {
  try {
    const record = await MealRecord.findOne({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (!record) {
      return res.status(404).json({ error: 'Meal record not found' });
    }

    res.json({ record });
  } catch (error) {
    console.error('Get meal record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 更新用餐记录
router.put('/records/:id', authenticateToken, async (req, res) => {
  try {
    const { error, value } = mealRecordSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ error: error.details[0].message });
    }

    const [updatedRows] = await MealRecord.update(value, {
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (updatedRows === 0) {
      return res.status(404).json({ error: 'Meal record not found' });
    }

    const updatedRecord = await MealRecord.findByPk(req.params.id);
    res.json({
      message: 'Meal record updated successfully',
      record: updatedRecord
    });
  } catch (error) {
    console.error('Update meal record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 删除用餐记录
router.delete('/records/:id', authenticateToken, async (req, res) => {
  try {
    const deletedRows = await MealRecord.destroy({
      where: {
        id: req.params.id,
        user_id: req.user.id
      }
    });

    if (deletedRows === 0) {
      return res.status(404).json({ error: 'Meal record not found' });
    }

    res.json({ message: 'Meal record deleted successfully' });
  } catch (error) {
    console.error('Delete meal record error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取用餐统计
router.get('/stats', authenticateToken, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const records = await MealRecord.findAll({
      where: {
        user_id: req.user.id,
        meal_date: {
          [Op.gte]: startDate
        }
      },
      order: [['meal_date', 'ASC']]
    });

    // 计算统计数据
    const stats = {
      totalRecords: records.length,
      averageCaloriesPerDay: 0,
      mealTypeDistribution: {
        breakfast: 0,
        lunch: 0,
        dinner: 0,
        snack: 0
      },
      totalCalories: 0
    };

    if (records.length > 0) {
      // 计算总卡路里
      const validCalories = records.filter(r => r.calories).map(r => parseFloat(r.calories));
      if (validCalories.length > 0) {
        stats.totalCalories = validCalories.reduce((a, b) => a + b, 0);
        
        // 计算每日平均卡路里（确保日期为Date对象）
        const uniqueDays = [
          ...new Set(
            records
              .map(r => {
                const d = r.meal_date instanceof Date ? r.meal_date : new Date(r.meal_date);
                // 使用本地日期字符串去重
                return d.toDateString();
              })
          )
        ];
        stats.averageCaloriesPerDay = (stats.totalCalories / uniqueDays.length).toFixed(2);
      }

      // 用餐类型分布
      records.forEach(record => {
        if (record.meal_type) {
          stats.mealTypeDistribution[record.meal_type]++;
        }
      });
    }

    res.json({ stats, records });
  } catch (error) {
    console.error('Get meal stats error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 获取每日用餐记录
router.get('/daily/:date', authenticateToken, async (req, res) => {
  try {
    const { date } = req.params;
    
    const records = await MealRecord.findAll({
      where: {
        user_id: req.user.id,
        meal_date: date
      },
      order: [['meal_time', 'ASC']]
    });

    // 按用餐类型分组
    const groupedRecords = {
      breakfast: records.filter(r => r.meal_type === 'breakfast'),
      lunch: records.filter(r => r.meal_type === 'lunch'),
      dinner: records.filter(r => r.meal_type === 'dinner'),
      snack: records.filter(r => r.meal_type === 'snack')
    };

    // 计算当日总卡路里
    const totalCalories = records
      .filter(r => r.calories)
      .reduce((sum, r) => sum + parseFloat(r.calories), 0);

    res.json({
      date,
      records: groupedRecords,
      totalCalories,
      totalMeals: records.length
    });
  } catch (error) {
    console.error('Get daily meals error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
