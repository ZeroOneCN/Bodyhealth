// Token 存储键名
const TOKEN_KEY = 'health_app_token';
const USER_KEY = 'health_app_user';

/**
 * 获取存储的 token
 * @returns {string|null} token
 */
export const getToken = () => {
  return localStorage.getItem(TOKEN_KEY);
};

/**
 * 设置 token
 * @param {string} token JWT token
 */
export const setToken = (token) => {
  localStorage.setItem(TOKEN_KEY, token);
};

/**
 * 移除 token
 */
export const removeToken = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

/**
 * 获取存储的用户信息
 * @returns {Object|null} 用户信息
 */
export const getUser = () => {
  const userStr = localStorage.getItem(USER_KEY);
  return userStr ? JSON.parse(userStr) : null;
};

/**
 * 设置用户信息
 * @param {Object} user 用户信息
 */
export const setUser = (user) => {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event('health_app_user_updated'));
};

/**
 * 检查用户是否已登录
 * @returns {boolean} 是否已登录
 */
export const isAuthenticated = () => {
  const token = getToken();
  if (!token) return false;
  
  try {
    // 简单检查 token 是否过期
    const payload = JSON.parse(atob(token.split('.')[1]));
    const currentTime = Date.now() / 1000;
    return payload.exp > currentTime;
  } catch (error) {
    console.error('Token validation error:', error);
    return false;
  }
};

/**
 * 登出用户
 */
export const logout = () => {
  removeToken();
  window.location.href = '/login';
};

/**
 * 获取 Authorization 头
 * @returns {Object} 包含 Authorization 头的对象
 */
export const getAuthHeader = () => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};
