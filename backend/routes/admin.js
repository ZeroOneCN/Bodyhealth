const express = require('express');
const { sequelize, User, HealthRecord, SleepRecord, MealRecord, BiochemicalTest, AIAnalysis } = require('../models');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const buildCountMap = (rows) => {
  const map = new Map();
  rows.forEach((row) => {
    const userId = row.get('user_id');
    const count = Number.parseInt(row.get('count'), 10) || 0;
    map.set(userId, count);
  });
  return map;
};

router.get('/analytics/usage', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const [
      totalUsers,
      healthTotals,
      sleepTotals,
      mealTotals,
      biochemicalTotals,
      aiTotals,
      users
    ] = await Promise.all([
      User.count(),
      HealthRecord.count(),
      SleepRecord.count(),
      MealRecord.count(),
      BiochemicalTest.count(),
      AIAnalysis.count(),
      User.findAll({
        attributes: ['id', 'username', 'name', 'email', 'phone', 'role', 'created_at'],
        order: [['id', 'ASC']]
      })
    ]);

    const [healthCounts, sleepCounts, mealCounts, biochemicalCounts, aiCounts] = await Promise.all([
      HealthRecord.findAll({
        attributes: ['user_id', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
        group: ['user_id']
      }),
      SleepRecord.findAll({
        attributes: ['user_id', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
        group: ['user_id']
      }),
      MealRecord.findAll({
        attributes: ['user_id', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
        group: ['user_id']
      }),
      BiochemicalTest.findAll({
        attributes: ['user_id', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
        group: ['user_id']
      }),
      AIAnalysis.findAll({
        attributes: ['user_id', [sequelize.fn('COUNT', sequelize.col('id')), 'count']],
        group: ['user_id']
      })
    ]);

    const healthMap = buildCountMap(healthCounts);
    const sleepMap = buildCountMap(sleepCounts);
    const mealMap = buildCountMap(mealCounts);
    const biochemicalMap = buildCountMap(biochemicalCounts);
    const aiMap = buildCountMap(aiCounts);

    const perUser = users.map((u) => ({
      id: u.id,
      username: u.username,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      created_at: u.created_at,
      health_records: healthMap.get(u.id) || 0,
      sleep_records: sleepMap.get(u.id) || 0,
      meal_records: mealMap.get(u.id) || 0,
      biochemical_tests: biochemicalMap.get(u.id) || 0,
      ai_analyses: aiMap.get(u.id) || 0
    }));

    const featureTotals = {
      health_records: healthTotals,
      sleep_records: sleepTotals,
      meal_records: mealTotals,
      biochemical_tests: biochemicalTotals,
      ai_analyses: aiTotals
    };
    const topFeatureKey = Object.keys(featureTotals).reduce((maxKey, key) => (
      featureTotals[key] > featureTotals[maxKey] ? key : maxKey
    ), 'health_records');

    res.json({
      summary: {
        users: totalUsers,
        ...featureTotals
      },
      top_feature: {
        key: topFeatureKey,
        count: featureTotals[topFeatureKey]
      },
      users: perUser
    });
  } catch (error) {
    console.error('Admin usage analytics error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
