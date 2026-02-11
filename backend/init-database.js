const { syncDatabase } = require('./models');
const { sequelize } = require('./models/database');
require('dotenv').config();

const initDatabase = async () => {
  console.log('开始初始化数据库...');
  
  try {
    // 测试数据库连接
    console.log('测试数据库连接...');
    await sequelize.authenticate();
    console.log('数据库连接成功！');
    
    // 同步数据库模型（创建表）
    console.log('同步数据库模型...');
    await syncDatabase(false); // false表示不强制重建表
    
    console.log('数据库初始化完成！');
    console.log('已创建的数据表:');
    console.log('- users (用户表)');
    console.log('- health_records (健康记录表)');
    console.log('- biochemical_tests (生化检查表)');
    console.log('- sleep_records (睡眠记录表)');
    console.log('- meal_records (饮食记录表)');
    console.log('- system_configs (系统配置表)');
    console.log('- reminder_settings (提醒设置表)');
    console.log('- ai_analyses (AI分析表)');
    
    process.exit(0);
  } catch (error) {
    console.error('数据库初始化失败:', error.message);
    console.error('请检查数据库配置和连接信息');
    process.exit(1);
  }
};

// 如果直接运行此文件，则执行初始化
if (require.main === module) {
  initDatabase();
}

module.exports = { initDatabase };