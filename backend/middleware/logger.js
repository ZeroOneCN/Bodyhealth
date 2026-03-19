/**
 * 日志中间件 - 格式化请求日志
 */

const chalk = require('chalk');

// 颜色定义（如果没有 chalk，使用空函数）
const colors = {
  blue: typeof chalk === 'function' && chalk.blue ? chalk.blue : (str) => str,
  green: typeof chalk === 'function' && chalk.green ? chalk.green : (str) => str,
  yellow: typeof chalk === 'function' && chalk.yellow ? chalk.yellow : (str) => str,
  red: typeof chalk === 'function' && chalk.red ? chalk.red : (str) => str,
  cyan: typeof chalk === 'function' && chalk.cyan ? chalk.cyan : (str) => str,
  gray: typeof chalk === 'function' && chalk.gray ? chalk.gray : (str) => str,
  magenta: typeof chalk === 'function' && chalk.magenta ? chalk.magenta : (str) => str,
};

// 获取当前时间戳
const getTimestamp = () => {
  const now = new Date();
  return now.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
};

// 获取状态码颜色
const getStatusColor = (statusCode) => {
  if (statusCode >= 500) return colors.red;
  if (statusCode >= 400) return colors.yellow;
  if (statusCode >= 300) return colors.cyan;
  return colors.green;
};

// 获取响应时间颜色
const getResponseTimeColor = (ms) => {
  if (ms >= 1000) return colors.red;
  if (ms >= 500) return colors.yellow;
  return colors.green;
};

// 格式化字节大小
const formatBytes = (bytes) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// 日志分隔线
const separator = '─'.repeat(80);

/**
 * 请求日志中间件
 */
const requestLogger = (req, res, next) => {
  const startTime = Date.now();
  const timestamp = getTimestamp();

  // 请求开始日志
  console.log('\n' + colors.gray('┌' + separator));
  console.log(colors.gray('│ ') + colors.cyan('📥 请求') + ' ' + colors.gray(timestamp));
  console.log(colors.gray('│'));
  console.log(colors.gray('│ ') + colors.blue(req.method.padEnd(6)) + ' ' + colors.magenta(req.originalUrl || req.url));
  
  // 显示请求体（如果有）
  if (req.body && Object.keys(req.body).length > 0 && !req.originalUrl?.includes('/login')) {
    const bodyStr = JSON.stringify(req.body, null, 2);
    if (bodyStr.length < 200) {
      console.log(colors.gray('│ ') + colors.yellow('Body: ') + bodyStr.replace(/\n/g, '\n' + colors.gray('│ ')));
    }
  }

  // 显示查询参数（如果有）
  if (req.query && Object.keys(req.query).length > 0) {
    console.log(colors.gray('│ ') + colors.yellow('Query: ') + JSON.stringify(req.query));
  }

  // 监听响应完成事件
  const originalEnd = res.end;
  res.end = function(chunk, encoding) {
    const responseTime = Date.now() - startTime;
    const statusCode = res.statusCode;
    const statusColor = getStatusColor(statusCode);
    const timeColor = getResponseTimeColor(responseTime);

    // 响应日志
    console.log(colors.gray('│'));
    console.log(colors.gray('│ ') + colors.cyan('📤 响应'));
    console.log(colors.gray('│ ') + statusColor(`   状态: ${statusCode}`) + ' ' + timeColor(`(${responseTime}ms)`));
    
    // 显示响应大小
    const contentLength = res.getHeader('content-length');
    if (contentLength) {
      console.log(colors.gray('│ ') + colors.gray(`   大小: ${formatBytes(parseInt(contentLength))}`));
    }

    console.log(colors.gray('└' + separator));

    originalEnd.call(this, chunk, encoding);
  };

  next();
};

/**
 * 系统日志工具
 */
const logger = {
  info: (message, ...args) => {
    console.log(colors.blue('ℹ'), colors.blue('[' + getTimestamp() + ']'), message, ...args);
  },
  success: (message, ...args) => {
    console.log(colors.green('✓'), colors.green('[' + getTimestamp() + ']'), message, ...args);
  },
  warn: (message, ...args) => {
    console.log(colors.yellow('⚠'), colors.yellow('[' + getTimestamp() + ']'), message, ...args);
  },
  error: (message, ...args) => {
    console.log(colors.red('✗'), colors.red('[' + getTimestamp() + ']'), message, ...args);
  },
  debug: (message, ...args) => {
    if (process.env.NODE_ENV === 'development') {
      console.log(colors.gray('🔍'), colors.gray('[' + getTimestamp() + ']'), message, ...args);
    }
  },
  divider: (title) => {
    console.log('\n' + colors.cyan('═'.repeat(40)));
    if (title) console.log(colors.cyan('  ' + title));
    console.log(colors.cyan('═'.repeat(40)) + '\n');
  }
};

module.exports = {
  requestLogger,
  logger
};