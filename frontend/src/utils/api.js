import axios from 'axios';
import { message } from 'antd';
import { getToken, logout } from './auth';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器
api.interceptors.request.use(
  (config) => {
    if (typeof config?.url === 'string' && config.url.startsWith('/')) {
      config.url = config.url.replace(/^\/+/, '');
    }
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器
api.interceptors.response.use(
  (response) => {
    return response.data;
  },
  (error) => {
    const { response } = error;
    const requestUrl = String(error?.config?.url || '');

    if (response) {
      const { status, data } = response;
      const isAuthRequest = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');
      const isUserBanned = data?.error_code === 'USER_BANNED';
      
      switch (status) {
        case 401:
          if (isAuthRequest) {
            if (isUserBanned) {
              break;
            }
            message.error('账号或密码错误');
            break;
          }
          message.error('登录已过期，请重新登录');
          logout();
          break;
        case 403:
          if (isAuthRequest) {
            if (isUserBanned) {
              break;
            }
            message.error('账号或密码错误');
            break;
          }
          message.error('没有权限访问该资源');
          break;
        case 404:
          message.error('请求的资源不存在');
          break;
        case 422:
          message.error(data.message || '请求参数错误');
          break;
        case 500:
          message.error('服务器内部错误');
          break;
        default:
          message.error(data.error || data.message || '请求失败');
      }
    } else if (error.code === 'ECONNABORTED') {
      if (!error?.config?.silentTimeout) {
        message.error('请求超时，请检查网络连接');
      }
    } else {
      message.error('网络错误，请检查网络连接');
    }
    
    return Promise.reject(error);
  }
);

// API 方法封装
export const authAPI = {
  // 用户注册
  register: (data) => api.post('/auth/register', data),
  
  // 用户登录
  login: (data) => api.post('/auth/login', data),
};

export const userAPI = {
  // 获取用户信息
  getProfile: () => api.get('/users/profile'),
  
  // 更新用户信息
  updateProfile: (data) => api.put('/users/profile', data),

  dismissEmailPrompt: () => api.post('/users/email-prompt/dismiss'),
};

export const healthAPI = {
  // 内部：字段映射
  _toPayload: (values = {}) => {
    const payload = {
      record_date: values.recordDate,
      weight: values.weight,
      height: values.height,
      waist_circumference: values.waistCircumference,
      hip_circumference: values.hipCircumference,
      body_fat_percentage: values.bodyFatPercentage,
      heart_rate: values.heartRate,
      blood_pressure_systolic: values.systolicBP,
      blood_pressure_diastolic: values.diastolicBP,
      body_temperature: values.bodyTemperature,
      blood_sugar: values.bloodSugar,
    };
    if (values.notes === null) {
      payload.notes = null;
    } else if (typeof values.notes === 'string') {
      const trimmed = values.notes.trim();
      payload.notes = trimmed.length > 0 ? trimmed : null;
    }
    return payload;
  },
  _fromRecord: (r = {}) => ({
    id: r.id,
    recordDate: r.record_date || r.recordDate,
    weight: r.weight,
    height: r.height,
    waistCircumference: r.waist_circumference || r.waistCircumference,
    hipCircumference: r.hip_circumference || r.hipCircumference,
    bodyFatPercentage: r.body_fat_percentage || r.bodyFatPercentage,
    heartRate: r.heart_rate || r.heartRate,
    systolicBP: r.blood_pressure_systolic || r.systolicBP,
    diastolicBP: r.blood_pressure_diastolic || r.diastolicBP,
    bodyTemperature: r.body_temperature || r.bodyTemperature,
    bloodSugar: r.blood_sugar || r.bloodSugar,
    notes: r.notes,
  }),
  
  // 创建健康记录
  createRecord: (values) => api.post('/health/records', healthAPI._toPayload(values)),
  
  // 获取健康记录列表（含查询参数映射）
  getRecords: async (params = {}) => {
    const query = {
      page: params.page,
      limit: params.limit,
      start_date: params.startDate,
      end_date: params.endDate,
    };
    const data = await api.get('/health/records', { params: query });
    const rows = (data?.records || []).map(healthAPI._fromRecord);
    return { records: rows, pagination: data?.pagination };
  },
  
  // 获取单个健康记录
  getRecord: async (id) => {
    const data = await api.get(`/health/records/${id}`);
    return { record: healthAPI._fromRecord(data?.record || data) };
  },
  
  // 更新健康记录
  updateRecord: (id, values) => api.put(`/health/records/${id}`, healthAPI._toPayload(values)),
  
  // 删除健康记录
  deleteRecord: (id) => api.delete(`/health/records/${id}`),
  
  // 获取健康统计（支持传数字天数）
  getStats: async (params) => {
    const query = typeof params === 'number' ? { days: params } : params;
    const res = await api.get('/health/stats', { params: query });
    const s = res?.stats || {};
    const bp = s.averageBloodPressure || {};
    const records = Array.isArray(res?.records) ? res.records : [];
    const toNum = (v) => {
      const n = Number.parseFloat(v);
      return Number.isFinite(n) ? n : null;
    };
    const calcTrend = (items, getter) => {
      const values = items.map(getter).filter((v) => v !== null);
      if (values.length < 2) return 0;
      const diff = values[values.length - 1] - values[0];
      return Number.isFinite(diff) ? Number(diff.toFixed(2)) : 0;
    };
    return {
      totalRecords: s.totalRecords || 0,
      avgWeight: s.averageWeight || 0,
      avgBloodPressure: { systolic: bp.systolic || 0, diastolic: bp.diastolic || 0 },
      avgSystolicBP: bp.systolic || 0,
      avgDiastolicBP: bp.diastolic || 0,
      avgHeartRate: s.averageHeartRate || 0,
      avgBodyTemperature: s.averageBodyTemperature || 0,
      avgBloodSugar: s.averageBloodSugar || 0,
      weightTrend: calcTrend(records, (r) => toNum(r.weight)),
      heartRateTrend: calcTrend(records, (r) => toNum(r.heart_rate)),
    };
  },
  
  // 兼容页面用法：列表、增删改别名
  getList: async (params) => {
    const query = {
      page: params?.page,
      limit: params?.limit,
      start_date: params?.startDate,
      end_date: params?.endDate,
    };
    const data = await api.get('/health/records', { params: query });
    const total = data?.pagination?.total ?? data?.total ?? 0;
    const rows = (data?.records || []).map(healthAPI._fromRecord);
    return { records: rows, total };
  },
  create: (values) => api.post('/health/records', healthAPI._toPayload(values)),
  update: (id, values) => api.put(`/health/records/${id}`, healthAPI._toPayload(values)),
  delete: (id) => api.delete(`/health/records/${id}`),
};

export const sleepAPI = {
  // 内部：字段映射
  _toPayload: (values = {}) => {
    const payload = {
      sleep_date: values.sleepDate,
      bedtime: values.bedTime,
      wake_time: values.wakeTime,
      sleep_duration: values.duration,
      sleep_quality: values.quality,
      deep_sleep: values.deepSleep,
      light_sleep: values.lightSleep,
    };
    if (values.notes === null) {
      payload.notes = null;
    } else if (typeof values.notes === 'string') {
      const trimmed = values.notes.trim();
      payload.notes = trimmed.length > 0 ? trimmed : null;
    }
    return payload;
  },
  _fromRecord: (r = {}) => ({
    id: r.id,
    sleepDate: r.sleep_date || r.sleepDate,
    bedTime: r.bedtime || r.bedTime,
    wakeTime: r.wake_time || r.wakeTime,
    duration: r.sleep_duration || r.duration,
    quality: r.sleep_quality || r.quality,
    deepSleep: r.deep_sleep || r.deepSleep, // 后端暂无，保留兼容
    lightSleep: r.light_sleep || r.lightSleep, // 后端暂无，保留兼容
    notes: r.notes,
  }),
  
  // 创建睡眠记录
  createRecord: (values) => api.post('/sleep/records', sleepAPI._toPayload(values)),
  
  // 获取睡眠记录列表（含查询参数映射）
  getRecords: async (params = {}) => {
    const query = {
      page: params.page,
      limit: params.limit,
      start_date: params.startDate,
      end_date: params.endDate,
    };
    const data = await api.get('/sleep/records', { params: query });
    const rows = (data?.records || []).map(sleepAPI._fromRecord);
    return { records: rows, pagination: data?.pagination };
  },
  
  // 获取单个睡眠记录
  getRecord: async (id) => {
    const data = await api.get(`/sleep/records/${id}`);
    return { record: sleepAPI._fromRecord(data?.record || data) };
  },
  
  // 更新睡眠记录
  updateRecord: (id, values) => api.put(`/sleep/records/${id}`, sleepAPI._toPayload(values)),
  
  // 删除睡眠记录
  deleteRecord: (id) => api.delete(`/sleep/records/${id}`),
  
  // 获取睡眠统计（支持传数字天数）
  getStats: async (params) => {
    const query = typeof params === 'number' ? { days: params } : params;
    const res = await api.get('/sleep/stats', { params: query });
    const s = res?.stats || {};
    const records = Array.isArray(res?.records) ? res.records : [];
    const toNum = (v) => {
      const n = Number.parseFloat(v);
      return Number.isFinite(n) ? n : null;
    };
    const calcTrend = (items) => {
      const values = items.map((r) => toNum(r.sleep_duration)).filter((v) => v !== null);
      if (values.length < 2) return 0;
      const diff = values[values.length - 1] - values[0];
      return Number.isFinite(diff) ? Number(diff.toFixed(2)) : 0;
    };
    return {
      totalRecords: s.totalRecords || 0,
      avgSleepDuration: s.averageSleepDuration || 0,
      avgDuration: s.averageSleepDuration || 0,
      qualityDistribution: s.sleepQualityDistribution || { excellent: 0, good: 0, fair: 0, poor: 0 },
      durationTrend: calcTrend(records),
    };
  },
  
  // 兼容页面用法：列表、增删改别名
  getList: async (params) => {
    const query = {
      page: params?.page,
      limit: params?.limit,
      start_date: params?.startDate,
      end_date: params?.endDate,
    };
    const data = await api.get('/sleep/records', { params: query });
    const total = data?.pagination?.total ?? data?.total ?? 0;
    const rows = (data?.records || []).map(sleepAPI._fromRecord);
    return { records: rows, total };
  },
  create: (values) => api.post('/sleep/records', sleepAPI._toPayload(values)),
  update: (id, values) => api.put(`/sleep/records/${id}`, sleepAPI._toPayload(values)),
  delete: (id) => api.delete(`/sleep/records/${id}`),
};

export const mealAPI = {
  // 内部：字段映射
  _toPayload: (values = {}) => {
    const payload = {
      meal_date: values.mealDate,
      meal_type: values.mealType,
      meal_time: values.mealTime,
      food_description: values.foodName,
      calories: values.calories,
      protein: values.protein,
      carbohydrates: values.carbohydrates,
      fat: values.fat,
    };
    if (values.notes === null) {
      payload.notes = null;
    } else if (typeof values.notes === 'string') {
      const trimmed = values.notes.trim();
      payload.notes = trimmed.length > 0 ? trimmed : null;
    }
    return payload;
  },
  _fromRecord: (r = {}) => ({
    id: r.id,
    mealDate: r.meal_date || r.mealDate,
    mealType: r.meal_type || r.mealType,
    mealTime: r.meal_time || r.mealTime,
    foodName: r.food_description || r.foodName,
    calories: r.calories,
    protein: r.protein, // 后端暂无，保留兼容
    carbohydrates: r.carbohydrates, // 后端暂无，保留兼容
    fat: r.fat, // 后端暂无，保留兼容
    notes: r.notes,
  }),
  
  // 创建用餐记录
  createRecord: (values) => api.post('/meals/records', mealAPI._toPayload(values)),
  
  // 获取用餐记录列表（含查询参数映射）
  getRecords: async (params = {}) => {
    const query = {
      page: params.page,
      limit: params.limit,
      start_date: params.startDate,
      end_date: params.endDate,
      meal_type: params.mealType,
    };
    const data = await api.get('/meals/records', { params: query });
    const rows = (data?.records || []).map(mealAPI._fromRecord);
    return { records: rows, pagination: data?.pagination };
  },
  
  // 获取单个用餐记录
  getRecord: async (id) => {
    const data = await api.get(`/meals/records/${id}`);
    return { record: mealAPI._fromRecord(data?.record || data) };
  },
  
  // 更新用餐记录
  updateRecord: (id, values) => api.put(`/meals/records/${id}`, mealAPI._toPayload(values)),
  
  // 删除用餐记录
  deleteRecord: (id) => api.delete(`/meals/records/${id}`),
  
  // 获取用餐统计（支持传数字天数）
  getStats: async (params) => {
    const query = typeof params === 'number' ? { days: params } : params;
    const res = await api.get('/meals/stats', { params: query });
    const s = res?.stats || {};
    return {
      totalRecords: s.totalRecords || 0,
      avgCaloriesPerDay: s.averageCaloriesPerDay || 0,
      mealTypeDistribution: s.mealTypeDistribution || { breakfast: 0, lunch: 0, dinner: 0, snack: 0 },
      totalCalories: s.totalCalories || 0,
    };
  },
  
  // 获取每日用餐记录
  getDailyRecords: (date) => api.get(`/meals/daily/${date}`),
  
  // 兼容页面用法：列表、增删改别名
  getList: async (params) => {
    const query = {
      page: params?.page,
      limit: params?.limit,
      start_date: params?.startDate,
      end_date: params?.endDate,
      meal_type: params?.mealType,
    };
    const data = await api.get('/meals/records', { params: query });
    const total = data?.pagination?.total ?? data?.total ?? 0;
    const rows = (data?.records || []).map(mealAPI._fromRecord);
    return { records: rows, total };
  },
  create: (values) => api.post('/meals/records', mealAPI._toPayload(values)),
  update: (id, values) => api.put(`/meals/records/${id}`, mealAPI._toPayload(values)),
  delete: (id) => api.delete(`/meals/records/${id}`),
  
  // 兼容页面用法：每日用餐别名，调整键名为 meals
  getDailyMeals: async (date) => {
    const data = await api.get(`/meals/daily/${date}`);
    const grouped = data?.records || {};
    // 将分组内的记录字段转换
    const mapGroup = (arr = []) => arr.map(mealAPI._fromRecord);
    return {
      date: data?.date,
      meals: {
        breakfast: mapGroup(grouped.breakfast),
        lunch: mapGroup(grouped.lunch),
        dinner: mapGroup(grouped.dinner),
        snack: mapGroup(grouped.snack),
      },
      totalCalories: data?.totalCalories ?? 0,
      totalMeals: data?.totalMeals ?? 0,
    };
  },
};

export const biochemicalAPI = {
  // 字段映射：前端 -> 后端
  _toPayload: (values = {}) => {
    const testType = values.testType;
    const testName = values.testName || values.testType;
    const payload = {
      test_date: values.testDate,
      test_type: testType,
      test_name: testName,
      test_value: values.value,
      test_unit: values.unit,
      reference_range: values.referenceRange,
    };
    // notes 仅在非空时发送
    if (typeof values.notes === 'string') {
      const trimmed = values.notes.trim();
      if (trimmed.length > 0) {
        payload.notes = trimmed;
      }
    }
    return payload;
  },
  // 字段映射：后端 -> 前端
  _fromRecord: (r = {}) => {
    const rawValue = r.test_value ?? r.value;
    return {
      id: r.id,
      testDate: r.test_date || r.testDate,
      testType: r.test_type || r.testType,
      testName: r.test_name || r.testName || r.test_type || r.testType,
      value: rawValue,
      unit: r.test_unit ?? r.unit,
      referenceRange: r.reference_range ?? r.referenceRange,
      status: r.is_normal === true ? 'normal' : (r.is_normal === false ? 'abnormal' : (r.status || 'unknown')),
      notes: r.notes,
    };
  },

  // 创建生化检查记录
  createTest: (values) => api.post('/biochemical/tests', biochemicalAPI._toPayload(values)),
  
  // 获取生化检查记录列表
  getTests: async (params = {}) => {
    const query = {
      page: params.page,
      limit: params.limit,
      start_date: params.startDate,
      end_date: params.endDate,
      test_type: params.testType,
    };
    const data = await api.get('/biochemical/tests', { params: query });
    const rows = (data?.tests || []).map(biochemicalAPI._fromRecord);
    return { tests: rows, pagination: data?.pagination };
  },
  
  // 获取单个生化检查记录
  getTest: async (id) => {
    const data = await api.get(`/biochemical/tests/${id}`);
    return { test: biochemicalAPI._fromRecord(data?.test || data) };
  },
  
  // 更新生化检查记录
  updateTest: (id, values) => api.put(`/biochemical/tests/${id}`, biochemicalAPI._toPayload(values)),
  
  // 删除生化检查记录
  deleteTest: (id) => api.delete(`/biochemical/tests/${id}`),
  
  // 获取检查类型列表
  getTestTypes: () => api.get('/biochemical/test-types'),
  getTestsStats: (params = {}) => {
    const query = {
      start_date: params.startDate,
      end_date: params.endDate,
      test_type: params.testType,
    };
    return api.get('/biochemical/tests/stats', { params: query });
  },

  getUnits: () => api.get('/biochemical/units'),
  createUnit: (data) => api.post('/biochemical/units', data),
  deleteUnit: (id) => api.delete(`/biochemical/units/${id}`),
  getAdminUnits: () => api.get('/biochemical/admin/units'),
  updateAdminUnit: (id, data) => api.put(`/biochemical/admin/units/${id}`, data),

  getTemplates: () => api.get('/biochemical/templates'),
  createTemplate: (data) => api.post('/biochemical/templates', data),
  deleteTemplate: (id) => api.delete(`/biochemical/templates/${id}`),

  getAdminTemplates: () => api.get('/biochemical/admin/templates'),
  getAdminTemplate: (id) => api.get(`/biochemical/admin/templates/${id}`),
  createAdminTemplate: (data) => api.post('/biochemical/admin/templates', data),
  updateAdminTemplate: (id, data) => api.put(`/biochemical/admin/templates/${id}`, data),
  deleteAdminTemplate: (id) => api.delete(`/biochemical/admin/templates/${id}`),

  createBatch: (data) => api.post('/biochemical/tests/batch', data),
  parseImport: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post('/biochemical/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  
  // 兼容页面用法：列表、增删改别名
  getList: async (params = {}) => {
    const query = {
      page: params.page,
      limit: params.limit,
      start_date: params.startDate,
      end_date: params.endDate,
      test_type: params.testType,
    };
    const data = await api.get('/biochemical/tests', { params: query });
    const total = data?.pagination?.total ?? data?.total ?? 0;
    const rows = (data?.tests || []).map(biochemicalAPI._fromRecord);
    return { records: rows, total };
  },
  getRecords: async (params = {}) => {
    const query = {
      page: params.page,
      limit: params.limit,
      start_date: params.startDate,
      end_date: params.endDate,
      test_type: params.testType,
    };
    const data = await api.get('/biochemical/tests', { params: query });
    const total = data?.pagination?.total ?? data?.total ?? 0;
    const rows = (data?.tests || []).map(biochemicalAPI._fromRecord);
    return { data: { records: rows, total } };
  },
  createRecord: (values) => api.post('/biochemical/tests', biochemicalAPI._toPayload(values)),
  updateRecord: (id, values) => api.put(`/biochemical/tests/${id}`, biochemicalAPI._toPayload(values)),
  deleteRecord: (id) => api.delete(`/biochemical/tests/${id}`),
};

export const aiAPI = {
  // 请求AI分析
  requestAnalysis: (data) => api.post('/ai/analyze', data),
  
  // 获取AI分析历史
  getAnalysisHistory: (params) => api.get('/ai/history', { params }),
  
  // 获取单个AI分析
  getAnalysis: (id) => api.get(`/ai/analysis/${id}`),
  
  // 删除AI分析
  deleteAnalysis: (id) => api.delete(`/ai/analysis/${id}`),
  
  // 兼容Dashboard用法：获取列表别名
  getList: (params) => api.get('/ai/history', { params }),

  // 食物营养分析
  analyzeNutrition: async (payload = {}) => {
    const body = { food_name: String(payload.food_name || payload.foodName || '').trim() };
    return api.post('/ai/nutrition', body);
  },

  // 内部：将后端分析记录映射为前端页面期望结构
  _fromAnalysis: (r = {}) => {
    const createdAt = r.created_at || r.createdAt || r.analysis_date;
    const raw = String(r.ai_suggestions || '').replace(/\r\n/g, '\n');
    // 优先使用后端结构化字段
    const structured = {
      summary: r.summary,
      suggestions: Array.isArray(r.suggestions) ? r.suggestions : undefined,
      risks: Array.isArray(r.risks) ? r.risks : undefined,
      healthScore: typeof r.health_score === 'number' ? r.health_score : undefined,
    };
    // 若后端未提供结构化，尝试从 ai_suggestions 中解析JSON
    const tryParseJSON = (text) => {
      const strip = text.replace(/```json[\s\S]*?```/g, (m) => m.replace(/```json|```/g, ''))
                        .replace(/```[\s\S]*?```/g, (m) => m.replace(/```/g, ''));
      try { return JSON.parse(strip); } catch(_) {}
      const first = strip.indexOf('{');
      const last = strip.lastIndexOf('}');
      if (first >= 0 && last > first) {
        try { return JSON.parse(strip.slice(first, last + 1)); } catch(_) {}
      }
      return null;
    };
    let summary = structured.summary;
    let suggestions = structured.suggestions;
    let risks = structured.risks;
    let healthScore = structured.healthScore;
    if (!suggestions || !summary) {
      const parsed = tryParseJSON(raw);
      if (parsed && typeof parsed === 'object') {
        if (!summary && typeof parsed.summary === 'string') summary = parsed.summary;
        if (!suggestions && Array.isArray(parsed.suggestions)) suggestions = parsed.suggestions;
        if (!risks && Array.isArray(parsed.risks)) risks = parsed.risks;
        if (healthScore === undefined && typeof parsed.healthScore === 'number') healthScore = parsed.healthScore;
      }
    }
    // 将 data_summary(JSON字符串) 转为友好的摘要文本与结构
    let dataSummaryObj = null;
    if (typeof r.data_summary === 'string' && r.data_summary.trim().startsWith('{')) {
      try {
        dataSummaryObj = JSON.parse(r.data_summary);
      } catch (_) {}
    }
    const buildSummaryText = (obj) => {
      if (!obj || typeof obj !== 'object') return null;
      const total = obj['总记录数'] || obj['total'] || {};
      const weight = obj['体重统计'];
      const bp = obj['血压统计'];
      const parts = [];
      if (total) {
        const h = total['健康记录'] ?? total.health ?? 0;
        const s = total['睡眠记录'] ?? total.sleep ?? 0;
        const m = total['饮食记录'] ?? total.meal ?? 0;
        const b = total['生化检查'] ?? total.biochemical ?? 0;
        parts.push(`总记录数：健康${h}、睡眠${s}、饮食${m}、生化${b}`);
      }
      if (weight) {
        const avg = weight['平均值'] || weight.avg;
        const hi = weight['最高值'] || weight.max;
        const lo = weight['最低值'] || weight.min;
        if (avg || hi || lo) {
          parts.push(`体重：平均${avg || '-'}，最高${hi || '-'}，最低${lo || '-'}`);
        }
      }
      if (bp) {
        const sp = bp['平均收缩压'] || bp.avgSystolic;
        const dp = bp['平均舒张压'] || bp.avgDiastolic;
        if (sp || dp) {
          parts.push(`血压：收缩压${sp || '-'}，舒张压${dp || '-'}`);
        }
      }
      return parts.length ? parts.join('。') + '。' : null;
    };
    const summaryFromJson = buildSummaryText(dataSummaryObj);
    // 清理文本并生成摘要/建议回退
    const cleaned = raw
      .split('\n')
      .map(line => line.replace(/^\s*[-*•]\s+/, '').replace(/^\s*\d+[.)]\s+/, ''))
      .join('\n');
    if (!summary || typeof summary !== 'string') {
      const paragraphs = cleaned
        .split(/\n{2,}/)
        .map(p => p.trim())
        .filter(Boolean);
      const suggestionParas = paragraphs.filter(p => /建议|改善|推荐/.test(p));
      const summaryParas = suggestionParas.length ? paragraphs.filter(p => !/建议|改善|推荐/.test(p)) : paragraphs;
      summary = summaryFromJson || (summaryParas.length ? summaryParas.join('\n\n') : cleaned);
      if (!suggestions) {
        suggestions = suggestionParas.length ? suggestionParas : cleaned
          .split(/(?<=[。！？])\s+/)
          .map(s => s.trim())
          .filter(s => s.length >= 8);
      }
    }
    // 健康评分兜底到70
    if (typeof healthScore !== 'number') healthScore = 70;
    const analysisType = r.analysis_type || r.analysisType || 'daily';
    return {
      id: r.id,
      title: '健康分析报告',
      type: analysisType,
      createdAt,
      healthScore,
      summary,
      suggestions,
      risks: Array.isArray(risks) ? risks : [],
      dataSummary: dataSummaryObj || undefined,
      dataSource: (structured.summary || structured.suggestions || structured.risks) ? '结构化AI' : '综合数据',
    };
  },

  // 供 AIAnalysis 页面使用：获取分析列表（支持前端过滤）
  getAnalyses: async (params = {}) => {
    const query = { page: 1, limit: 50 };
    const data = await api.get('/ai/history', { params: query });
    const rows = (data?.analyses || []).map(aiAPI._fromAnalysis);
    // 前端过滤：时间范围与类型
    const { startDate, endDate, type } = params || {};
    const filtered = rows.filter(item => {
      let ok = true;
      if (startDate) ok = ok && String(item.createdAt) >= String(startDate);
      if (endDate) ok = ok && String(item.createdAt) <= String(endDate);
      if (type) ok = ok && item.type === type;
      return ok;
    });
    return { data: { analyses: filtered } };
  },

  // 供 AIAnalysis 页面使用：生成新的分析
  generateAnalysis: async (payload = {}) => {
    const body = {
      analysis_type: payload.analysisType || 'daily',
      days: payload.days || 7,
      start_date: payload.startDate,
      end_date: payload.endDate,
      test_types: Array.isArray(payload.testTypes) ? payload.testTypes : undefined,
      include_health: typeof payload.includeHealth === 'boolean' ? payload.includeHealth : undefined,
      include_sleep: typeof payload.includeSleep === 'boolean' ? payload.includeSleep : undefined,
      include_meal: typeof payload.includeMeal === 'boolean' ? payload.includeMeal : undefined,
      include_biochemical: typeof payload.includeBiochemical === 'boolean' ? payload.includeBiochemical : undefined,
    };
    const res = await api.post('/ai/analyze', body, { timeout: 60000, silentTimeout: true });
    const a = res?.analysis || res;
    const mapped = aiAPI._fromAnalysis(a || {});
    return { data: mapped };
  },
};

export const configAPI = {
  // 获取所有配置（映射为 Settings 期望的 camelCase 字段）
  getConfigs: async () => {
    const res = await api.get('/config');
    const cfg = res?.configs || {};
    const getVal = (k, def) => {
      const v = cfg[k]?.value;
      return v !== undefined ? v : def;
    };
    const toBool = (v, def) => {
      if (v === undefined) return def;
      return String(v).toLowerCase() === 'true';
    };
    const toInt = (v, def) => {
      if (v === undefined) return def;
      const n = parseInt(v, 10);
      return Number.isNaN(n) ? def : n;
    };
    const data = {
      aiAnalysisEnabled: toBool(getVal('ai_analysis_enabled', undefined), true),
      autoAnalysisInterval: toInt(getVal('auto_analysis_interval', undefined), 7),
      dataRetentionDays: toInt(getVal('data_retention_days', undefined), 365),
      notificationEnabled: toBool(getVal('notification_enabled', undefined), true),
    };
    return { data };
  },
  getSystemConfigs: async () => {
    const res = await api.get('/config?scope=system');
    const cfg = res?.configs || {};
    const getVal = (k, def) => {
      const v = cfg[k]?.value;
      return v !== undefined ? v : def;
    };
    const toBool = (v, def) => {
      if (v === undefined) return def;
      return String(v).toLowerCase() === 'true';
    };
    const toInt = (v, def) => {
      if (v === undefined) return def;
      const n = parseInt(v, 10);
      return Number.isNaN(n) ? def : n;
    };
    const toFloat = (v, def) => {
      if (v === undefined) return def;
      const n = parseFloat(v);
      return Number.isNaN(n) ? def : n;
    };
    const data = {
      thresholdBpSystolicLow: toFloat(getVal('threshold_bp_systolic_low', undefined), 90),
      thresholdBpSystolicHigh: toFloat(getVal('threshold_bp_systolic_high', undefined), 140),
      thresholdBpDiastolicLow: toFloat(getVal('threshold_bp_diastolic_low', undefined), 60),
      thresholdBpDiastolicHigh: toFloat(getVal('threshold_bp_diastolic_high', undefined), 90),
      thresholdBloodSugarLow: toFloat(getVal('threshold_blood_sugar_low', undefined), 3.9),
      thresholdBloodSugarHigh: toFloat(getVal('threshold_blood_sugar_high', undefined), 6.1),
      thresholdWeightChangePct: toFloat(getVal('threshold_weight_change_pct', undefined), 5),
      defaultReminderTime: String(getVal('default_reminder_time', undefined) || '20:00'),
      defaultReminderFrequencyDays: toInt(getVal('default_reminder_frequency_days', undefined), 1),
      defaultReminderEnabled: toBool(getVal('default_reminder_enabled', undefined), true),
      weeklyReportCron: String(getVal('weekly_report_cron', undefined) || '0 20 * * 0'),
      aiDailyLimit: toInt(getVal('ai_daily_limit', undefined), 20),
      aiNutritionDailyLimit: toInt(getVal('ai_nutrition_daily_limit', undefined), 20),
      webhookMinIntervalSeconds: toInt(getVal('webhook_min_interval_seconds', undefined), 0),
      deepseekApiUrl: String(getVal('deepseek_api_url', undefined) || ''),
      deepseekApiKey: String(getVal('deepseek_api_key', undefined) || '')
    };
    return { data };
  },
  
  // 获取配置：若传 key 则返回原始结构；不传则返回映射后的 Settings 用数据
  getConfig: async (key) => {
    if (!key) {
      return configAPI.getConfigs();
    }
    const res = await api.get(`/config/${key}`);
    return { data: res?.config };
  },
  
  // 设置配置（后端为 POST /config）
  setConfig: (data) => api.post('/config', data),
  
  // 批量设置配置
  batchSetConfigs: (data) => api.post('/config/batch', data),
  
  // 删除配置
  deleteConfig: (key) => api.delete(`/config/${key}`),
  
  // 兼容Settings：批量更新配置（对象转数组，统一为 snake_case 键并转字符串值）
  updateConfig: async (newConfig) => {
    const keyMap = {
      aiAnalysisEnabled: 'ai_analysis_enabled',
      autoAnalysisInterval: 'auto_analysis_interval',
      dataRetentionDays: 'data_retention_days',
      notificationEnabled: 'notification_enabled',
    };
    const toStringVal = (v) => {
      if (typeof v === 'boolean') return v ? 'true' : 'false';
      return String(v);
    };
    const configs = Object.entries(newConfig || {}).map(([k, v]) => ({
      config_key: keyMap[k] || k,
      config_value: toStringVal(v),
    }));
    const res = await api.post('/config/batch', { configs });
    return { data: res.results || [] };
  },
  
  // 兼容Settings：用户信息更新别名
  updateProfile: async (data) => {
    const res = await api.put('/users/profile', data);
    return { data: res.user };
  },
};

export const shareAPI = {
  getRoles: () => api.get('/shares/roles'),
  getGroups: () => api.get('/shares/groups'),
  createGroup: (data) => api.post('/shares/groups', data),
  deleteGroup: (groupId) => api.delete(`/shares/groups/${groupId}`),
  leaveGroup: (groupId) => api.post(`/shares/groups/${groupId}/leave`),
  getMembers: (groupId) => api.get(`/shares/groups/${groupId}/members`),
  removeMember: (groupId, memberId) => api.delete(`/shares/groups/${groupId}/members/${memberId}`),
  createInvite: (groupId, data) => api.post(`/shares/groups/${groupId}/invites`, data),
  getInvites: () => api.get('/shares/invites'),
  acceptInvite: (id) => api.post(`/shares/invites/${id}/accept`),
  declineInvite: (id) => api.post(`/shares/invites/${id}/decline`),
  cancelInvite: (id) => api.delete(`/shares/invites/${id}`),
  getMemberHealthRecords: (groupId, memberId, params) => api.get(`/shares/groups/${groupId}/members/${memberId}/health-records`, { params }),
  getMemberSleepRecords: (groupId, memberId, params) => api.get(`/shares/groups/${groupId}/members/${memberId}/sleep-records`, { params }),
  getMemberMealRecords: (groupId, memberId, params) => api.get(`/shares/groups/${groupId}/members/${memberId}/meal-records`, { params }),
  getMemberBiochemicalTests: (groupId, memberId, params) => api.get(`/shares/groups/${groupId}/members/${memberId}/biochemical-tests`, { params })
};

export const adminUserAPI = {
  getUsers: (params) => api.get('/users/admin/users', { params }),
  getUser: (id) => api.get(`/users/admin/users/${id}`),
  getUserHealthRecords: (id, params) => api.get(`/users/admin/users/${id}/health-records`, { params }),
  getUserSleepRecords: (id, params) => api.get(`/users/admin/users/${id}/sleep-records`, { params }),
  getUserMealRecords: (id, params) => api.get(`/users/admin/users/${id}/meal-records`, { params }),
  getUserBiochemicalTests: (id, params) => api.get(`/users/admin/users/${id}/biochemical-tests`, { params }),
  getUserAiAnalyses: (id, params) => api.get(`/users/admin/users/${id}/ai-analyses`, { params }),
  banUser: (id, data) => api.post(`/users/admin/users/${id}/ban`, data),
  unbanUser: (id) => api.post(`/users/admin/users/${id}/unban`)
};

export const adminAnalyticsAPI = {
  getUsage: (params) => api.get('/admin/analytics/usage', { params })
};

export const reminderAPI = {
  // 创建提醒设置
  createSetting: (data) => api.post('/reminders/settings', data),
  
  // 获取提醒设置列表
  getSettings: (params) => api.get('/reminders/settings', { params }),
  
  // 获取单个提醒设置
  getSetting: (id) => api.get(`/reminders/settings/${id}`),
  
  // 更新提醒设置
  updateSetting: (id, data) => api.put(`/reminders/settings/${id}`, data),
  
  // 删除提醒设置
  deleteSetting: (id) => api.delete(`/reminders/settings/${id}`),
  
  // 启用/禁用提醒设置
  toggleSetting: (id) => api.patch(`/reminders/settings/${id}/toggle`),
  
  // 获取启用的提醒设置
  getActiveSettings: () => api.get('/reminders/active'),
  
  // 兼容Settings：提醒别名（字段转换，类型统一为 *_record）
  getReminders: async () => {
    const data = await api.get('/reminders/settings');
    const labelMap = {
      health_record: '健康记录',
      meal: '用餐',
      sleep: '睡眠',
      biochemical_test: '生化检查',
      custom: '自定义',
    };
    const normalizeType = (t) => {
      if (t === 'meal') return 'meal_record';
      if (t === 'sleep') return 'sleep_record';
      return t; // health_record, biochemical_test, custom
    };
    const items = (data?.settings || []).map((s) => ({
      id: s.id,
      title: s.message_template || `${labelMap[s.reminder_type] || '提醒'}`,
      description: s.message_template || '',
      type: normalizeType(s.reminder_type),
      time: s.reminder_time,
      enabled: !!s.is_enabled,
      daysOfWeek: typeof s.days_of_week === 'string' && s.days_of_week.length > 0
        ? s.days_of_week.split(',').map(x => parseInt(x, 10)).filter(n => Number.isInteger(n))
        : []
    }));
    return { data: items };
  },
  createReminder: (values) => {
    const toBackendType = (t) => {
      if (t === 'meal_record') return 'meal';
      if (t === 'sleep_record') return 'sleep';
      return t; // health_record, biochemical_test, custom
    };
    const payload = {
      reminder_type: toBackendType(values.type),
      reminder_time: values.time,
      is_enabled: !!values.enabled,
      message_template: values.title || values.description || '',
      frequency_days: values.frequency_days || 1,
      days_of_week: Array.isArray(values.daysOfWeek) ? values.daysOfWeek : undefined,
    };
    return api.post('/reminders/settings', payload);
  },
  updateReminder: (id, values) => {
    const toBackendType = (t) => {
      if (t === 'meal_record') return 'meal';
      if (t === 'sleep_record') return 'sleep';
      return t; // health_record, biochemical_test, custom
    };
    const payload = {
      reminder_type: toBackendType(values.type),
      reminder_time: values.time,
      is_enabled: !!values.enabled,
      message_template: values.title || values.description || '',
      frequency_days: values.frequency_days || 1,
      days_of_week: Array.isArray(values.daysOfWeek) ? values.daysOfWeek : undefined,
    };
    return api.put(`/reminders/settings/${id}`, payload);
  },
  deleteReminder: (id) => api.delete(`/reminders/settings/${id}`),
};

export const webhookAPI = {
  // 测试webhook连接
  testConnection: (data) => api.post('/webhook/test', data),
  
  // 发送测试消息
  sendTestMessage: () => api.post('/webhook/send-test'),
  
  // 发送健康提醒
  sendReminder: (data) => api.post('/webhook/send-reminder', data),
  
  // 发送AI分析结果
  sendAnalysis: (data) => api.post('/webhook/send-analysis', data),
  
  // 发送健康统计
  sendStats: (data) => api.post('/webhook/send-stats', data),
  
  // 获取webhook状态
  getStatus: () => api.get('/webhook/status'),
  
  // 兼容Settings：Webhook 列表与操作别名
  getWebhooks: async () => {
    // 读取配置中心，支持事件与启用状态
    const cfgRes = await api.get('/config');
    const cfg = cfgRes?.configs || {};
    const url = cfg['wechat_webhook_url']?.value;
    const eventsRaw = cfg['wechat_webhook_events']?.value;
    const enabledRaw = cfg['wechat_webhook_enabled']?.value;
    const enabled = enabledRaw === undefined ? true : String(enabledRaw || '').toLowerCase() === 'true';
    let events = [];
    if (typeof eventsRaw === 'string' && eventsRaw.length > 0) {
      try { events = JSON.parse(eventsRaw); } catch(_) {
        // 兼容逗号分隔字符串
        events = eventsRaw.split(',').map(s => s.trim()).filter(Boolean);
      }
    }
    if (url) {
      return { data: [{ id: 1, name: '微信Webhook', url, enabled, events }] };
    }
    return { data: [] };
  },
  createWebhook: async (values) => {
    const configs = [
      { config_key: 'wechat_webhook_url', config_value: values.url, description: values.name || '微信Webhook' },
      { config_key: 'wechat_webhook_enabled', config_value: values.enabled ? 'true' : 'false', description: 'Webhook启用' },
      { config_key: 'wechat_webhook_events', config_value: JSON.stringify(values.events || []), description: 'Webhook事件' },
    ];
    return api.post('/config/batch', { configs });
  },
  updateWebhook: async (id, values) => {
    const configs = [
      { config_key: 'wechat_webhook_url', config_value: values.url, description: values.name || '微信Webhook' },
      { config_key: 'wechat_webhook_enabled', config_value: values.enabled ? 'true' : 'false', description: 'Webhook启用' },
      { config_key: 'wechat_webhook_events', config_value: JSON.stringify(values.events || []), description: 'Webhook事件' },
    ];
    return api.post('/config/batch', { configs });
  },
  deleteWebhook: (id) => api.delete('/config/wechat_webhook_url'),
  testWebhook: async (id) => {
    // 直接从配置读取 URL
    const res = await api.get('/config/wechat_webhook_url');
    const url = res?.config?.value;
    if (!url) {
      throw new Error('未配置Webhook地址');
    }
    return api.post('/webhook/test', { webhook_url: url });
  },
};

export default api;
