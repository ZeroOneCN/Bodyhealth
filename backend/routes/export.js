const express = require('express');
const { HealthRecord, SleepRecord, MealRecord, BiochemicalTest, AIAnalysis } = require('../models');
const { authenticateToken } = require('../middleware/auth');
const { Op } = require('sequelize');
const moment = require('moment');

const router = express.Router();

// 将数据转换为 CSV 格式
const toCSV = (data, headers) => {
  if (!data || data.length === 0) return '';
  
  const headerRow = headers.map(h => h.label).join(',');
  const rows = data.map(item => {
    return headers.map(h => {
      let value = item[h.key];
      if (value === null || value === undefined) value = '';
      // 处理包含逗号或引号的值
      if (typeof value === 'string' && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
        value = `"${value.replace(/"/g, '""')}"`;
      }
      return value;
    }).join(',');
  });
  
  return [headerRow, ...rows].join('\n');
};

// 导出健康记录
router.get('/health', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date, format = 'csv' } = req.query;
    
    const whereClause = { user_id: req.user.id };
    if (start_date && end_date) {
      whereClause.record_date = { [Op.between]: [start_date, end_date] };
    }
    
    const records = await HealthRecord.findAll({
      where: whereClause,
      order: [['record_date', 'DESC']]
    });
    
    const headers = [
      { key: 'record_date', label: '记录日期' },
      { key: 'weight', label: '体重(kg)' },
      { key: 'height', label: '身高(cm)' },
      { key: 'waist_circumference', label: '腰围(cm)' },
      { key: 'hip_circumference', label: '臀围(cm)' },
      { key: 'body_fat_percentage', label: '体脂率(%)' },
      { key: 'blood_pressure_systolic', label: '收缩压(mmHg)' },
      { key: 'blood_pressure_diastolic', label: '舒张压(mmHg)' },
      { key: 'heart_rate', label: '心率(次/分)' },
      { key: 'body_temperature', label: '体温(°C)' },
      { key: 'blood_sugar', label: '血糖(mmol/L)' },
      { key: 'notes', label: '备注' }
    ];
    
    const data = records.map(r => r.toJSON());
    
    if (format === 'json') {
      res.json({ data });
    } else {
      const csv = toCSV(data, headers);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=health_records_${moment().format('YYYYMMDD')}.csv`);
      // 添加 BOM 以支持 Excel 正确显示中文
      res.send('\uFEFF' + csv);
    }
  } catch (error) {
    console.error('Export health records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 导出睡眠记录
router.get('/sleep', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date, format = 'csv' } = req.query;
    
    const whereClause = { user_id: req.user.id };
    if (start_date && end_date) {
      whereClause.sleep_date = { [Op.between]: [start_date, end_date] };
    }
    
    const records = await SleepRecord.findAll({
      where: whereClause,
      order: [['sleep_date', 'DESC']]
    });
    
    const headers = [
      { key: 'sleep_date', label: '睡眠日期' },
      { key: 'bedtime', label: '入睡时间' },
      { key: 'wake_time', label: '起床时间' },
      { key: 'sleep_duration', label: '睡眠时长(小时)' },
      { key: 'sleep_quality', label: '睡眠质量' },
      { key: 'deep_sleep', label: '深睡时长(小时)' },
      { key: 'light_sleep', label: '浅睡时长(小时)' },
      { key: 'notes', label: '备注' }
    ];
    
    const data = records.map(r => r.toJSON());
    
    if (format === 'json') {
      res.json({ data });
    } else {
      const csv = toCSV(data, headers);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=sleep_records_${moment().format('YYYYMMDD')}.csv`);
      res.send('\uFEFF' + csv);
    }
  } catch (error) {
    console.error('Export sleep records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 导出饮食记录
router.get('/meals', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date, format = 'csv' } = req.query;
    
    const whereClause = { user_id: req.user.id };
    if (start_date && end_date) {
      whereClause.meal_date = { [Op.between]: [start_date, end_date] };
    }
    
    const records = await MealRecord.findAll({
      where: whereClause,
      order: [['meal_date', 'DESC']]
    });
    
    const headers = [
      { key: 'meal_date', label: '用餐日期' },
      { key: 'meal_type', label: '用餐类型' },
      { key: 'meal_time', label: '用餐时间' },
      { key: 'food_description', label: '食物描述' },
      { key: 'calories', label: '热量(kcal)' },
      { key: 'protein', label: '蛋白质(g)' },
      { key: 'carbohydrates', label: '碳水化合物(g)' },
      { key: 'fat', label: '脂肪(g)' },
      { key: 'notes', label: '备注' }
    ];
    
    const data = records.map(r => r.toJSON());
    
    if (format === 'json') {
      res.json({ data });
    } else {
      const csv = toCSV(data, headers);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=meal_records_${moment().format('YYYYMMDD')}.csv`);
      res.send('\uFEFF' + csv);
    }
  } catch (error) {
    console.error('Export meal records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 导出生化检查记录
router.get('/biochemical', authenticateToken, async (req, res) => {
  try {
    const { start_date, end_date, format = 'csv' } = req.query;
    
    const whereClause = { user_id: req.user.id };
    if (start_date && end_date) {
      whereClause.test_date = { [Op.between]: [start_date, end_date] };
    }
    
    const records = await BiochemicalTest.findAll({
      where: whereClause,
      order: [['test_date', 'DESC']]
    });
    
    const headers = [
      { key: 'test_date', label: '检查日期' },
      { key: 'test_type', label: '检查类型' },
      { key: 'test_name', label: '检查项目' },
      { key: 'test_value', label: '检查值' },
      { key: 'test_unit', label: '单位' },
      { key: 'reference_range', label: '参考范围' },
      { key: 'is_normal', label: '是否正常' },
      { key: 'notes', label: '备注' }
    ];
    
    const data = records.map(r => {
      const item = r.toJSON();
      item.is_normal = item.is_normal ? '正常' : '异常';
      return item;
    });
    
    if (format === 'json') {
      res.json({ data });
    } else {
      const csv = toCSV(data, headers);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=biochemical_records_${moment().format('YYYYMMDD')}.csv`);
      res.send('\uFEFF' + csv);
    }
  } catch (error) {
    console.error('Export biochemical records error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 导出所有数据
router.get('/all', authenticateToken, async (req, res) => {
  try {
    const { format = 'csv' } = req.query;
    
    const [healthRecords, sleepRecords, mealRecords, biochemicalRecords] = await Promise.all([
      HealthRecord.findAll({ where: { user_id: req.user.id }, order: [['record_date', 'DESC']] }),
      SleepRecord.findAll({ where: { user_id: req.user.id }, order: [['sleep_date', 'DESC']] }),
      MealRecord.findAll({ where: { user_id: req.user.id }, order: [['meal_date', 'DESC']] }),
      BiochemicalTest.findAll({ where: { user_id: req.user.id }, order: [['test_date', 'DESC']] })
    ]);
    
    if (format === 'json') {
      res.json({
        healthRecords: healthRecords.map(r => r.toJSON()),
        sleepRecords: sleepRecords.map(r => r.toJSON()),
        mealRecords: mealRecords.map(r => r.toJSON()),
        biochemicalRecords: biochemicalRecords.map(r => r.toJSON())
      });
    } else {
      // 生成多个 CSV 内容
      const healthHeaders = [
        { key: 'record_date', label: '记录日期' },
        { key: 'weight', label: '体重(kg)' },
        { key: 'blood_pressure_systolic', label: '收缩压(mmHg)' },
        { key: 'blood_pressure_diastolic', label: '舒张压(mmHg)' },
        { key: 'heart_rate', label: '心率(次/分)' },
        { key: 'blood_sugar', label: '血糖(mmol/L)' }
      ];
      
      const sleepHeaders = [
        { key: 'sleep_date', label: '睡眠日期' },
        { key: 'sleep_duration', label: '睡眠时长(小时)' },
        { key: 'sleep_quality', label: '睡眠质量' }
      ];
      
      const mealHeaders = [
        { key: 'meal_date', label: '用餐日期' },
        { key: 'meal_type', label: '用餐类型' },
        { key: 'food_description', label: '食物描述' },
        { key: 'calories', label: '热量(kcal)' }
      ];
      
      const biochemicalHeaders = [
        { key: 'test_date', label: '检查日期' },
        { key: 'test_name', label: '检查项目' },
        { key: 'test_value', label: '检查值' },
        { key: 'test_unit', label: '单位' }
      ];
      
      const csv = [
        '【健康记录】',
        toCSV(healthRecords.map(r => r.toJSON()), healthHeaders),
        '',
        '【睡眠记录】',
        toCSV(sleepRecords.map(r => r.toJSON()), sleepHeaders),
        '',
        '【饮食记录】',
        toCSV(mealRecords.map(r => r.toJSON()), mealHeaders),
        '',
        '【生化检查】',
        toCSV(biochemicalRecords.map(r => {
          const item = r.toJSON();
          item.is_normal = item.is_normal ? '正常' : '异常';
          return item;
        }), biochemicalHeaders)
      ].join('\n');
      
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=all_health_data_${moment().format('YYYYMMDD')}.csv`);
      res.send('\uFEFF' + csv);
    }
  } catch (error) {
    console.error('Export all data error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;