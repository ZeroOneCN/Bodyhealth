const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = 9504;

// 导入日志中间件
const { requestLogger, logger } = require('./middleware/logger');

// 导入服务
const schedulerService = require('./services/schedulerService');
// 导入数据库同步
const { syncDatabase } = require('./models');

// 信任代理设置（修复express-rate-limit警告）
app.set('trust proxy', 1);

// 安全中间件
app.use(helmet());
app.use(cors());

// 速率限制
const isProd = process.env.NODE_ENV === 'production';
const limiter = rateLimit({
  windowMs: isProd ? 15 * 60 * 1000 : 60 * 1000,
  limit: isProd ? 100 : 1000,
  standardHeaders: true,
  legacyHeaders: false
});
app.use(limiter);

// 解析中间件
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 请求日志中间件
app.use(requestLogger);

// 静态文件服务
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 路由
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/health', require('./routes/health'));
app.use('/api/biochemical', require('./routes/biochemical'));
app.use('/api/export', require('./routes/export'));
app.use('/api/sleep', require('./routes/sleep'));
app.use('/api/meals', require('./routes/meals'));
app.use('/api/config', require('./routes/config'));
app.use('/api/reminders', require('./routes/reminders'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/webhook', require('./routes/webhooks'));
app.use('/api/shares', require('./routes/shares'));

// 健康检查端点
app.get('/health', (req, res) => {
  const timestamp = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);
  res.json({ status: 'OK', timestamp });
});

// 404处理
app.use('*', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// 错误处理中间件
app.use((err, req, res, next) => {
  logger.error('服务器错误:', err.message);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 启动服务器
const startServer = async () => {
  try {
    logger.divider('身体健康数据管理系统');
    
    // 启动前同步数据库
    await syncDatabase(false);
    logger.success('数据库同步完成');

    // 初始化定时任务调度器
    await schedulerService.initialize();
    logger.success('调度程序服务已初始化');

    // 启动服务器
    app.listen(PORT, '0.0.0.0', () => {
      logger.divider('服务器启动成功');
      logger.info(`服务地址: http://localhost:${PORT}`);
      logger.info(`健康检查: http://localhost:${PORT}/health`);
      logger.info(`API 前缀: /api`);
      logger.divider();
    });
  } catch (error) {
    logger.error('服务器启动失败:', error.message);
    process.exit(1);
  }
};

// 优雅关闭
process.on('SIGTERM', () => {
  logger.warn('收到 SIGTERM 信号，正在优雅关闭...');
  schedulerService.stop();
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.warn('收到 SIGINT 信号，正在优雅关闭...');
  schedulerService.stop();
  process.exit(0);
});

startServer();

module.exports = app;