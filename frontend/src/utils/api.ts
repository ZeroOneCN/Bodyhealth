import axios, { AxiosInstance, AxiosRequestConfig, InternalAxiosRequestConfig } from 'axios';
import { getToken, logout } from './auth';
import type {
  User,
  HealthRecord,
  SleepRecord,
  MealRecord,
  BiochemicalRecord,
  AIAnalysis,
  PaginationParams,
  PaginationResponse,
  HealthStats,
  SleepStats,
  MealStats,
  SleepQuality,
} from '../types';

// 智能提取文本中的风险和建议
function extractFromText(text: string): {
  summary: string;
  suggestions: string[];
  risks: string[];
  preventiveMeasures: string[];
} {
  const result = {
    summary: text,
    suggestions: [] as string[],
    risks: [] as string[],
    preventiveMeasures: [] as string[],
  };

  if (!text || typeof text !== 'string') return result;

  // 先尝试解析为 JSON
  let jsonData: Record<string, unknown> | null = null;
  let cleanText = text;
  
  // 清理可能的代码块标记
  cleanText = cleanText.replace(/```json\n?/g, '').replace(/```\n?/g, '');
  
  // 尝试解析 JSON
  try {
    const first = cleanText.indexOf('{');
    const last = cleanText.lastIndexOf('}');
    if (first >= 0 && last > first) {
      const candidate = cleanText.slice(first, last + 1);
      jsonData = JSON.parse(candidate);
    }
  } catch (e) {
    // 解析失败，继续文本处理
  }

  // 如果成功解析 JSON，直接使用
  if (jsonData) {
    if (typeof jsonData.summary === 'string') {
      result.summary = jsonData.summary;
    }
    if (Array.isArray(jsonData.risks)) {
      result.risks = jsonData.risks.filter((r): r is string => typeof r === 'string');
    }
    if (Array.isArray(jsonData.suggestions)) {
      result.suggestions = jsonData.suggestions.filter((s): s is string => typeof s === 'string');
    }
    if (Array.isArray(jsonData.preventiveMeasures)) {
      result.preventiveMeasures = jsonData.preventiveMeasures.filter((p): p is string => typeof p === 'string');
    }
    return result;
  }

  // 清理 JSON 格式标记
  cleanText = cleanText
    .replace(/"[a-zA-Z]+":\s*\[/g, '')  // 移除 "key": [
    .replace(/"[a-zA-Z]+":\s*"/g, '')   // 移除 "key": "
    .replace(/\],?/g, '')               // 移除 ],
    .replace(/",?/g, '')                // 移除 ",
    .replace(/[\[\]{}"]/g, '')          // 移除 JSON 符号
    .replace(/\\n/g, '\n')              // 处理转义换行
    .trim();

  // 按句子分割
  const sentences = cleanText.split(/[。！？；\n]+/).filter(s => s.trim());

  // 风险关键词 - 通用关键词，不针对特定疾病
  const riskIndicators = [
    '异常', '升高', '降低', '偏高', '偏低', '超标', '风险', '警惕',
    '不足', '过多', '缺乏', '危险', '警告', '严重', '显著升高', '显著降低',
    '超出', '低于正常', '高于正常', '不正常', '需关注', '需注意', '关键问题',
    '核心问题', '突出问题', '立即关注', '需立即', '需及时', '病变', '损害'
  ];

  // 建议关键词
  const suggestionKeywords = [
    '建议', '应该', '需要', '推荐', '可以', '应当', '最好', '尽量',
    '避免', '减少', '增加', '保持', '改善', '调整', '适当', '定期',
    '有助于', '有利于', '要', '尝试', '考虑', '坚持', '保证', '严格控制'
  ];

  // 预防措施关键词
  const preventiveKeywords = [
    '预防', '监测', '复查', '随访', '检查', '治疗', '干预', '管理',
    '控制', '调节', '补充', '限制', '戒', '运动', '饮食', '就医', '遵医嘱'
  ];

  // 正常指标关键词
  const normalIndicators = [
    '正常范围', '正常内', '未见明显异常', '基本正常', '处于正常', '在正常', '均正常'
  ];

  const summarySentences: string[] = [];
  const extractedRisks: string[] = [];
  const extractedSuggestions: string[] = [];
  const extractedPreventive: string[] = [];

  for (const sentence of sentences) {
    let trimmed = sentence.trim();
    if (!trimmed || trimmed.length < 5) continue;
    
    // 清理开头和结尾的特殊字符
    trimmed = trimmed.replace(/^[,，、\s]+/, '').replace(/[,，、\s]+$/, '');

    const isNormalIndicator = normalIndicators.some(kw => trimmed.includes(kw));
    const hasRiskIndicator = riskIndicators.some(kw => trimmed.includes(kw));
    const hasSuggestion = suggestionKeywords.some(kw => trimmed.includes(kw));
    const hasPreventive = preventiveKeywords.some(kw => trimmed.includes(kw));

    if (isNormalIndicator && !hasRiskIndicator) {
      summarySentences.push(trimmed);
    } else if (hasRiskIndicator && !hasSuggestion && !hasPreventive) {
      extractedRisks.push(trimmed);
    } else if (hasSuggestion && hasPreventive) {
      extractedPreventive.push(trimmed);
    } else if (hasSuggestion) {
      extractedSuggestions.push(trimmed);
    } else if (hasPreventive && !hasRiskIndicator) {
      extractedPreventive.push(trimmed);
    } else if (hasRiskIndicator) {
      extractedRisks.push(trimmed);
    } else {
      summarySentences.push(trimmed);
    }
  }

  if (extractedRisks.length > 0) {
    result.risks = extractedRisks;
  }
  if (extractedSuggestions.length > 0) {
    result.suggestions = extractedSuggestions;
  }
  if (extractedPreventive.length > 0) {
    result.preventiveMeasures = extractedPreventive;
  }

  if (extractedRisks.length > 0 || extractedSuggestions.length > 0 || extractedPreventive.length > 0) {
    result.summary = summarySentences.join('。');
    if (result.summary && !result.summary.endsWith('。')) {
      result.summary += '。';
    }
  }

  return result;
}

// API响应类型 - 使用宽松类型以兼容各种响应格式
interface ApiResponse<T = unknown> {
  success?: boolean;
  data?: T;
  error?: string;
  message?: string;
  records?: unknown[];
  tests?: unknown[];
  analyses?: unknown[];
  pagination?: PaginationResponse;
  total?: number;
  user?: User;
  users?: User[];
  stats?: Record<string, unknown>;
  record?: unknown;
  test?: unknown;
  analysis?: unknown;
  configs?: Record<string, { value: string; description?: string }>;
  config?: { value: string; description?: string };
  results?: Array<{ config_key: string; success: boolean }>;
  groups?: Array<{ id: number; name: string; description?: string }>;
  members?: Array<{ id: number; user_id: number; role: string; user: User }>;
  invites?: Array<{ id: number; group_id: number; status: string; expires_at: string }>;
  settings?: Array<Record<string, unknown>>;
  templates?: Array<Record<string, unknown>>;
  units?: Array<Record<string, unknown>>;
  // 额外字段
  date?: string;
  totalCalories?: number;
  totalMeals?: number;
  token?: string;
  rows?: unknown[];
  errors?: unknown[];
  template?: unknown;
  nutrition?: unknown;
  summary?: string;
  top_feature?: unknown;
  id?: number;
}

interface ApiError {
  response?: {
    status: number;
    data: {
      error?: string;
      message?: string;
      error_code?: string;
    };
  };
  code?: string;
  config?: {
    url?: string;
    silentTimeout?: boolean;
  };
}

const api: AxiosInstance = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (typeof config.url === 'string' && config.url.startsWith('/')) {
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
    // 对于 blob 类型的响应，返回完整的 response 对象
    if (response.config.responseType === 'blob') {
      return response;
    }
    return response.data;
  },
  (error: ApiError) => {
    const { response } = error;
    const requestUrl = String(error?.config?.url || '');

    if (response) {
      const { status, data } = response;
      const isAuthRequest = requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register');
      const isUserBanned = data?.error_code === 'USER_BANNED';

      switch (status) {
        case 401:
          if (isAuthRequest) {
            if (!isUserBanned) {
              console.error('账号或密码错误');
            }
          } else {
            console.error('登录已过期，请重新登录');
            logout();
          }
          break;
        case 403:
          if (!isAuthRequest || !isUserBanned) {
            console.error('没有权限访问该资源');
          }
          break;
        case 404:
          console.error('请求的资源不存在');
          break;
        case 422:
          console.error(data.message || '请求参数错误');
          break;
        case 500:
          console.error('服务器内部错误');
          break;
        default:
          console.error(data.error || data.message || '请求失败');
      }
    } else if (error.code === 'ECONNABORTED') {
      if (!error?.config?.silentTimeout) {
        console.error('请求超时，请检查网络连接');
      }
    } else {
      console.error('网络错误，请检查网络连接');
    }

    return Promise.reject(error);
  }
);

// 认证API
export const authAPI = {
  register: (data: { username: string; password: string; name?: string; email?: string; phone?: string; gender?: string }) =>
    api.post<unknown, ApiResponse>('/auth/register', data),
  login: (data: { account: string; password: string }) =>
    api.post<unknown, ApiResponse>('/auth/login', data),
};

// 用户API
export const userAPI = {
  getProfile: () => api.get<unknown, ApiResponse<User>>('/users/profile'),
  updateProfile: (data: Partial<User>) => api.put<unknown, ApiResponse<User>>('/users/profile', data),
  dismissEmailPrompt: () => api.post<unknown, ApiResponse>('/users/email-prompt/dismiss'),
};

// 健康记录API
export const healthAPI = {
  _toPayload: (values: Partial<HealthRecord> = {}) => {
    const payload: Record<string, unknown> = {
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
  _fromRecord: (r: unknown = {}): HealthRecord => {
    const rec = r as Record<string, unknown>;
    return {
    id: rec.id as number,
    recordDate: (rec.record_date || rec.recordDate) as string,
    weight: rec.weight as number | undefined,
    height: rec.height as number | undefined,
    waistCircumference: (rec.waist_circumference || rec.waistCircumference) as number | undefined,
    hipCircumference: (rec.hip_circumference || rec.hipCircumference) as number | undefined,
    bodyFatPercentage: (rec.body_fat_percentage || rec.bodyFatPercentage) as number | undefined,
    heartRate: (rec.heart_rate || rec.heartRate) as number | undefined,
    systolicBP: (rec.blood_pressure_systolic || rec.systolicBP) as number | undefined,
    diastolicBP: (rec.blood_pressure_diastolic || rec.diastolicBP) as number | undefined,
    bodyTemperature: (rec.body_temperature || rec.bodyTemperature) as number | undefined,
    bloodSugar: (rec.blood_sugar || rec.bloodSugar) as number | undefined,
    notes: rec.notes as string | undefined,
  }},

  // 统一命名的方法
  create: (values: Partial<HealthRecord>) =>
    api.post<unknown, ApiResponse>('/health/records', healthAPI._toPayload(values)),
  getRecords: async (params: PaginationParams = {}) => {
    const query = {
      page: params.page,
      limit: params.limit,
      start_date: params.startDate,
      end_date: params.endDate,
    };
    const data = await api.get<unknown, ApiResponse>('/health/records', { params: query });
    const rows = (data?.records || []).map((r: unknown) => healthAPI._fromRecord(r));
    return { records: rows, pagination: data?.pagination, total: data?.pagination?.total ?? data?.total ?? 0 };
  },
  getRecord: async (id: number) => {
    const data = await api.get<unknown, ApiResponse>(`/health/records/${id}`);
    return { record: healthAPI._fromRecord(data?.record || data) };
  },
  update: (id: number, values: Partial<HealthRecord>) =>
    api.put<unknown, ApiResponse>(`/health/records/${id}`, healthAPI._toPayload(values)),
  delete: (id: number) => api.delete<unknown, ApiResponse>(`/health/records/${id}`),
  getStats: async (params: number | { days?: number } = 7) => {
    const query = typeof params === 'number' ? { days: params } : params;
    const res = await api.get<unknown, ApiResponse>('/health/stats', { params: query });
    const s = res?.stats || {} as Record<string, unknown>;
    const bp = (s.averageBloodPressure || {}) as { systolic?: number; diastolic?: number };
    return {
      totalRecords: (s.totalRecords as number) || 0,
      avgWeight: (s.averageWeight as number) || 0,
      avgBloodPressure: { systolic: bp.systolic || 0, diastolic: bp.diastolic || 0 },
      avgSystolicBP: bp.systolic || 0,
      avgDiastolicBP: bp.diastolic || 0,
      avgHeartRate: (s.averageHeartRate as number) || 0,
      avgBodyTemperature: (s.averageBodyTemperature as number) || 0,
      avgBloodSugar: (s.averageBloodSugar as number) || 0,
      weightTrend: 0,
      heartRateTrend: 0,
    } as HealthStats;
  },
  
  // 别名（向后兼容）
  createRecord: function(values: Partial<HealthRecord>) { return this.create(values); },
  updateRecord: function(id: number, values: Partial<HealthRecord>) { return this.update(id, values); },
  deleteRecord: function(id: number) { return this.delete(id); },
  getList: function(params?: PaginationParams) { return this.getRecords(params); },
};

// 睡眠记录API
export const sleepAPI = {
  _toPayload: (values: Partial<SleepRecord> = {}) => {
    const payload: Record<string, unknown> = {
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
  _fromRecord: (r: unknown = {}): SleepRecord => {
    const rec = r as Record<string, unknown>;
    return {
    id: rec.id as number,
    sleepDate: (rec.sleep_date || rec.sleepDate) as string,
    bedTime: (rec.bedtime || rec.bedTime) as string,
    wakeTime: (rec.wake_time || rec.wakeTime) as string,
    duration: (rec.sleep_duration || rec.duration) as number,
    quality: (rec.sleep_quality || rec.quality) as SleepQuality,
    deepSleep: (rec.deep_sleep || rec.deepSleep) as number | undefined,
    lightSleep: (rec.light_sleep || rec.lightSleep) as number | undefined,
    notes: rec.notes as string | undefined,
  }},

  // 统一命名的方法
  create: (values: Partial<SleepRecord>) =>
    api.post<unknown, ApiResponse>('/sleep/records', sleepAPI._toPayload(values)),
  getRecords: async (params: PaginationParams = {}) => {
    const query = {
      page: params.page,
      limit: params.limit,
      start_date: params.startDate,
      end_date: params.endDate,
    };
    const data = await api.get<unknown, ApiResponse>('/sleep/records', { params: query });
    const rows = (data?.records || []).map((r: unknown) => sleepAPI._fromRecord(r));
    return { records: rows, pagination: data?.pagination, total: data?.pagination?.total ?? data?.total ?? 0 };
  },
  getRecord: async (id: number) => {
    const data = await api.get<unknown, ApiResponse>(`/sleep/records/${id}`);
    return { record: sleepAPI._fromRecord(data?.record || data) };
  },
  update: (id: number, values: Partial<SleepRecord>) =>
    api.put<unknown, ApiResponse>(`/sleep/records/${id}`, sleepAPI._toPayload(values)),
  delete: (id: number) => api.delete<unknown, ApiResponse>(`/sleep/records/${id}`),
  getStats: async (params: number | { days?: number } = 7) => {
    const query = typeof params === 'number' ? { days: params } : params;
    const res = await api.get<unknown, ApiResponse>('/sleep/stats', { params: query });
    const s = res?.stats || {} as Record<string, unknown>;
    return {
      totalRecords: (s.totalRecords as number) || 0,
      avgSleepDuration: (s.averageSleepDuration as number) || 0,
      avgDuration: (s.averageSleepDuration as number) || 0,
      qualityDistribution: (s.sleepQualityDistribution || { excellent: 0, good: 0, fair: 0, poor: 0 }) as SleepStats['qualityDistribution'],
      durationTrend: 0,
    } as SleepStats;
  },
  
  // 别名（向后兼容）
  createRecord: function(values: Partial<SleepRecord>) { return this.create(values); },
  updateRecord: function(id: number, values: Partial<SleepRecord>) { return this.update(id, values); },
  deleteRecord: function(id: number) { return this.delete(id); },
  getList: function(params?: PaginationParams) { return this.getRecords(params); },
};

// 用餐记录API
export const mealAPI = {
  _toPayload: (values: Partial<MealRecord> = {}) => {
    const payload: Record<string, unknown> = {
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
  _fromRecord: (r: unknown = {}): MealRecord => {
    const rec = r as Record<string, unknown>;
    return {
    id: rec.id as number,
    mealDate: (rec.meal_date || rec.mealDate) as string,
    mealType: (rec.meal_type || rec.mealType) as MealRecord['mealType'],
    mealTime: (rec.meal_time || rec.mealTime) as string | undefined,
    foodName: (rec.food_description || rec.foodName) as string,
    calories: rec.calories as number | undefined,
    protein: rec.protein as number | undefined,
    carbohydrates: rec.carbohydrates as number | undefined,
    fat: rec.fat as number | undefined,
    notes: rec.notes as string | undefined,
  }},

  // 统一命名的方法
  create: (values: Partial<MealRecord>) =>
    api.post<unknown, ApiResponse>('/meals/records', mealAPI._toPayload(values)),
  getRecords: async (params: PaginationParams & { mealType?: string } = {}) => {
    const query = {
      page: params.page,
      limit: params.limit,
      start_date: params.startDate,
      end_date: params.endDate,
      meal_type: params.mealType,
    };
    const data = await api.get<unknown, ApiResponse>('/meals/records', { params: query });
    const rows = (data?.records || []).map((r: unknown) => mealAPI._fromRecord(r));
    return { records: rows, pagination: data?.pagination, total: data?.pagination?.total ?? data?.total ?? 0 };
  },
  getRecord: async (id: number) => {
    const data = await api.get<unknown, ApiResponse>(`/meals/records/${id}`);
    return { record: mealAPI._fromRecord(data?.record || data) };
  },
  update: (id: number, values: Partial<MealRecord>) =>
    api.put<unknown, ApiResponse>(`/meals/records/${id}`, mealAPI._toPayload(values)),
  delete: (id: number) => api.delete<unknown, ApiResponse>(`/meals/records/${id}`),
  getStats: async (params: number | { days?: number } = 7) => {
    const query = typeof params === 'number' ? { days: params } : params;
    const res = await api.get<unknown, ApiResponse>('/meals/stats', { params: query });
    const s = res?.stats || {} as Record<string, unknown>;
    return {
      totalRecords: (s.totalRecords as number) || 0,
      avgCaloriesPerDay: (s.averageCaloriesPerDay as number) || 0,
      mealTypeDistribution: (s.mealTypeDistribution || { breakfast: 0, lunch: 0, dinner: 0, snack: 0 }) as MealStats['mealTypeDistribution'],
      totalCalories: (s.totalCalories as number) || 0,
    } as MealStats;
  },
  getDailyMeals: async (date: string) => {
    const data = await api.get<unknown, ApiResponse>(`/meals/daily/${date}`);
    const grouped = (data?.records || {}) as Record<string, unknown[]>;
    const mapGroup = (arr: unknown[] = []) => arr.map((r: unknown) => mealAPI._fromRecord(r));
    return {
      date: data?.date as string,
      meals: {
        breakfast: mapGroup(grouped.breakfast),
        lunch: mapGroup(grouped.lunch),
        dinner: mapGroup(grouped.dinner),
        snack: mapGroup(grouped.snack),
      },
      totalCalories: (data?.totalCalories as number) ?? 0,
      totalMeals: (data?.totalMeals as number) ?? 0,
    };
  },
  
  // 别名（向后兼容）
  createRecord: function(values: Partial<MealRecord>) { return this.create(values); },
  updateRecord: function(id: number, values: Partial<MealRecord>) { return this.update(id, values); },
  deleteRecord: function(id: number) { return this.delete(id); },
  getList: function(params?: PaginationParams & { mealType?: string }) { return this.getRecords(params); },
  getDailyRecords: function(date: string) { return this.getDailyMeals(date); },
};

// 生化检查API
export const biochemicalAPI = {
  _toPayload: (values: Partial<BiochemicalRecord> = {}) => {
    const testType = values.testType;
    const testName = values.testName || values.testType;
    const payload: Record<string, unknown> = {
      test_date: values.testDate,
      test_type: testType,
      test_name: testName,
      test_value: values.value,
      test_unit: values.unit,
      reference_range: values.referenceRange,
    };
    if (typeof values.notes === 'string') {
      const trimmed = values.notes.trim();
      if (trimmed.length > 0) {
        payload.notes = trimmed;
      }
    }
    return payload;
  },
  _fromRecord: (r: unknown = {}): BiochemicalRecord => {
    const rec = r as Record<string, unknown>;
    const rawValue = rec.test_value ?? rec.value;
    const statusValue = rec.is_normal === true ? 'normal' : (rec.is_normal === false ? 'abnormal' : 'unknown');
    return {
      id: rec.id as number,
      testDate: (rec.test_date || rec.testDate) as string,
      testType: (rec.test_type || rec.testType) as string,
      testName: (rec.test_name || rec.testName || rec.test_type || rec.testType) as string,
      value: rawValue as number | string,
      unit: (rec.test_unit ?? rec.unit) as string | undefined,
      referenceRange: (rec.reference_range ?? rec.referenceRange) as string | undefined,
      status: statusValue as 'normal' | 'abnormal' | 'unknown',
      notes: rec.notes as string | undefined,
    };
  },

  // 统一命名的方法
  create: (values: Partial<BiochemicalRecord>) =>
    api.post<unknown, ApiResponse>('/biochemical/tests', biochemicalAPI._toPayload(values)),
  getRecords: async (params: PaginationParams & { testType?: string } = {}) => {
    const query = {
      page: params.page,
      limit: params.limit,
      start_date: params.startDate,
      end_date: params.endDate,
      test_type: params.testType,
    };
    const data = await api.get<unknown, ApiResponse>('/biochemical/tests', { params: query });
    const rows = (data?.tests || []).map((r: unknown) => biochemicalAPI._fromRecord(r));
    return { records: rows, pagination: data?.pagination, total: data?.pagination?.total ?? data?.total ?? 0 };
  },
  getRecord: async (id: number) => {
    const data = await api.get<unknown, ApiResponse>(`/biochemical/tests/${id}`);
    return { record: biochemicalAPI._fromRecord(data?.test || data) };
  },
  update: (id: number, values: Partial<BiochemicalRecord>) =>
    api.put<unknown, ApiResponse>(`/biochemical/tests/${id}`, biochemicalAPI._toPayload(values)),
  delete: (id: number) => api.delete<unknown, ApiResponse>(`/biochemical/tests/${id}`),
  getTestTypes: () => api.get<unknown, ApiResponse>('/biochemical/test-types'),
  getStats: (params: { startDate?: string; endDate?: string; testType?: string } = {}) => {
    const query = {
      start_date: params.startDate,
      end_date: params.endDate,
      test_type: params.testType,
    };
    return api.get<unknown, ApiResponse>('/biochemical/tests/stats', { params: query });
  },
  getUnits: () => api.get<unknown, ApiResponse>('/biochemical/units'),
  createUnit: (data: { name: string; description?: string; unit_code?: string; unit_label?: string; is_enabled?: boolean }) =>
    api.post<unknown, ApiResponse>('/biochemical/units', data),
  deleteUnit: (id: number) => api.delete<unknown, ApiResponse>(`/biochemical/units/${id}`),
  getAdminUnits: () => api.get<unknown, ApiResponse>('/biochemical/admin/units'),
  updateAdminUnit: (id: number, data: Record<string, unknown>) =>
    api.put<unknown, ApiResponse>(`/biochemical/admin/units/${id}`, data),
  getTemplates: () => api.get<unknown, ApiResponse>('/biochemical/templates'),
  createTemplate: (data: Record<string, unknown>) =>
    api.post<unknown, ApiResponse>('/biochemical/templates', data),
  deleteTemplate: (id: number) => api.delete<unknown, ApiResponse>(`/biochemical/templates/${id}`),
  getAdminTemplates: () => api.get<unknown, ApiResponse>('/biochemical/admin/templates'),
  getAdminTemplate: (id: number) => api.get<unknown, ApiResponse>(`/biochemical/admin/templates/${id}`),
  createAdminTemplate: (data: Record<string, unknown>) =>
    api.post<unknown, ApiResponse>('/biochemical/admin/templates', data),
  updateAdminTemplate: (id: number, data: Record<string, unknown>) =>
    api.put<unknown, ApiResponse>(`/biochemical/admin/templates/${id}`, data),
  deleteAdminTemplate: (id: number) => api.delete<unknown, ApiResponse>(`/biochemical/admin/templates/${id}`),
  createBatch: (data: Record<string, unknown>) =>
    api.post<unknown, ApiResponse>('/biochemical/tests/batch', data),
  parseImport: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post<unknown, ApiResponse>('/biochemical/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },
  
  // 别名（向后兼容）
  createTest: function(values: Partial<BiochemicalRecord>) { return this.create(values); },
  getTests: function(params?: PaginationParams & { testType?: string }) { return this.getRecords(params); },
  getTest: function(id: number) { return this.getRecord(id); },
  updateTest: function(id: number, values: Partial<BiochemicalRecord>) { return this.update(id, values); },
  deleteTest: function(id: number) { return this.delete(id); },
  getTestsStats: function(params: { startDate?: string; endDate?: string; testType?: string }) { return this.getStats(params); },
  createRecord: function(values: Partial<BiochemicalRecord>) { return this.create(values); },
  updateRecord: function(id: number, values: Partial<BiochemicalRecord>) { return this.update(id, values); },
  deleteRecord: function(id: number) { return this.delete(id); },
  getList: function(params?: PaginationParams & { testType?: string }) { return this.getRecords(params); },
};

// AI分析API
export const aiAPI = {
  requestAnalysis: (data: Record<string, unknown>) => api.post<unknown, ApiResponse>('/ai/analyze', data),
  getAnalysisHistory: (params?: PaginationParams) => api.get<unknown, ApiResponse>('/ai/history', { params }),
  getAnalysis: (id: number) => api.get<unknown, ApiResponse>(`/ai/analysis/${id}`),
  deleteAnalysis: (id: number) => api.delete<unknown, ApiResponse>(`/ai/analysis/${id}`),
  getList: (params?: PaginationParams) => api.get<unknown, ApiResponse>('/ai/history', { params }),
  analyzeNutrition: async (payload: { food_name?: string; foodName?: string } = {}) => {
    const body = { food_name: String(payload.food_name || payload.foodName || '').trim() };
    return api.post<unknown, ApiResponse>('/ai/nutrition', body);
  },
  _fromAnalysis: (r: unknown = {}): AIAnalysis => {
    const rec = r as Record<string, unknown>;
    const createdAt = (rec.created_at || rec.createdAt || rec.analysis_date) as string;
    
    // 解析数据摘要
    let dataSummary = rec.data_summary as Record<string, unknown> | undefined;
    if (typeof dataSummary === 'string') {
      try {
        dataSummary = JSON.parse(dataSummary);
      } catch (e) {
        dataSummary = undefined;
      }
    }
    
    // 解析建议数组
    let suggestions = (rec.suggestions || []) as string[];
    let risks = (rec.risks || rec.risk || []) as string[];
    let preventiveMeasures = (rec.preventive_measures || rec.preventiveMeasures || []) as string[];
    
    // 解析健康评分
    let healthScore = 70;
    if (typeof rec.health_score === 'number') {
      healthScore = rec.health_score;
    } else if (typeof rec.healthScore === 'number') {
      healthScore = rec.healthScore;
    }
    
    // 获取摘要文本
    let summary = (rec.summary || (rec.ai_suggestions as string) || '') as string;
    
    // 如果没有结构化数据，尝试从摘要中智能提取
    if (suggestions.length === 0 && risks.length === 0 && summary) {
      const extracted = extractFromText(summary);
      if (extracted.suggestions.length > 0) {
        suggestions = extracted.suggestions;
      }
      if (extracted.risks.length > 0) {
        risks = extracted.risks;
      }
      if (extracted.preventiveMeasures.length > 0) {
        preventiveMeasures = extracted.preventiveMeasures;
      }
      // 使用清理后的摘要
      summary = extracted.summary;
    }
    
    return {
      id: rec.id as number,
      title: '健康分析报告',
      type: (rec.analysis_type || rec.analysisType || 'daily') as string,
      createdAt,
      healthScore,
      summary,
      suggestions,
      risks,
      preventiveMeasures,
      dataSummary,
      dataSource: '综合数据',
    };
  },
  getAnalyses: async (params: PaginationParams & { type?: string } = {}) => {
    const query = { page: 1, limit: 50 };
    const data = await api.get<unknown, ApiResponse>('/ai/history', { params: query });
    const rows = (data?.analyses || []).map((r: unknown) => aiAPI._fromAnalysis(r));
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
  generateAnalysis: async (payload: {
    analysisType?: string;
    days?: number;
    startDate?: string;
    endDate?: string;
    testTypes?: string[];
    includeHealth?: boolean;
    includeSleep?: boolean;
    includeMeal?: boolean;
    includeBiochemical?: boolean;
  } = {}) => {
    const body = {
      analysis_type: payload.analysisType || 'daily',
      days: payload.days || 7,
      start_date: payload.startDate,
      end_date: payload.endDate,
      test_types: payload.testTypes,
      include_health: payload.includeHealth,
      include_sleep: payload.includeSleep,
      include_meal: payload.includeMeal,
      include_biochemical: payload.includeBiochemical,
    };
    const res = await api.post<unknown, ApiResponse>('/ai/analyze', body, {
      timeout: 60000,
      silentTimeout: true
    } as AxiosRequestConfig & { silentTimeout?: boolean });
    const a = res?.analysis || res;
    const mapped = aiAPI._fromAnalysis(a as Record<string, unknown> || {});
    return { data: mapped };
  },
};

// 配置API
export const configAPI = {
  getConfigs: async () => {
    const res = await api.get<unknown, ApiResponse>('/config');
    const cfg = (res?.configs || {}) as Record<string, { value: string; description?: string }>;
    const getVal = (k: string, def?: string) => {
      const v = cfg[k]?.value;
      return v !== undefined ? v : def;
    };
    const toBool = (v: string | undefined, def: boolean) => {
      if (v === undefined) return def;
      return String(v).toLowerCase() === 'true';
    };
    const toInt = (v: string | undefined, def: number) => {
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
    const res = await api.get<unknown, ApiResponse>('/config?scope=system');
    const cfg = (res?.configs || {}) as Record<string, { value: string; description?: string }>;
    const getVal = (k: string, def?: string) => cfg[k]?.value ?? def;
    const toBool = (v: string | undefined, def: boolean) => v === undefined ? def : String(v).toLowerCase() === 'true';
    const toInt = (v: string | undefined, def: number) => {
      if (v === undefined) return def;
      const n = parseInt(v, 10);
      return Number.isNaN(n) ? def : n;
    };
    const toFloat = (v: string | undefined, def: number) => {
      if (v === undefined) return def;
      const n = parseFloat(v);
      return Number.isNaN(n) ? def : n;
    };
    return {
      data: {
        thresholdBpSystolicLow: toFloat(getVal('threshold_bp_systolic_low'), 90),
        thresholdBpSystolicHigh: toFloat(getVal('threshold_bp_systolic_high'), 140),
        thresholdBpDiastolicLow: toFloat(getVal('threshold_bp_diastolic_low'), 60),
        thresholdBpDiastolicHigh: toFloat(getVal('threshold_bp_diastolic_high'), 90),
        thresholdBloodSugarLow: toFloat(getVal('threshold_blood_sugar_low'), 3.9),
        thresholdBloodSugarHigh: toFloat(getVal('threshold_blood_sugar_high'), 6.1),
        thresholdWeightChangePct: toFloat(getVal('threshold_weight_change_pct'), 5),
        defaultReminderTime: getVal('default_reminder_time', '20:00'),
        defaultReminderFrequencyDays: toInt(getVal('default_reminder_frequency_days'), 1),
        defaultReminderEnabled: toBool(getVal('default_reminder_enabled'), true),
        weeklyReportCron: getVal('weekly_report_cron', '0 20 * * 0'),
        aiDailyLimit: toInt(getVal('ai_daily_limit'), 20),
        aiNutritionDailyLimit: toInt(getVal('ai_nutrition_daily_limit'), 20),
        webhookMinIntervalSeconds: toInt(getVal('webhook_min_interval_seconds'), 0),
        deepseekApiUrl: getVal('deepseek_api_url', ''),
        deepseekApiKey: getVal('deepseek_api_key', ''),
      }
    };
  },
  getConfig: async (key?: string) => {
    if (!key) return configAPI.getConfigs();
    const res = await api.get<unknown, ApiResponse>(`/config/${key}`);
    return { data: res?.config };
  },
  setConfig: (data: { config_key: string; config_value: string; description?: string }) =>
    api.post<unknown, ApiResponse>('/config', data),
  batchSetConfigs: (data: { configs: Array<{ config_key: string; config_value: string; description?: string }> }) =>
    api.post<unknown, ApiResponse>('/config/batch', data),
  deleteConfig: (key: string) => api.delete<unknown, ApiResponse>(`/config/${key}`),
  updateConfig: async (newConfig: Record<string, boolean | number | string>) => {
    const keyMap: Record<string, string> = {
      aiAnalysisEnabled: 'ai_analysis_enabled',
      autoAnalysisInterval: 'auto_analysis_interval',
      dataRetentionDays: 'data_retention_days',
      notificationEnabled: 'notification_enabled',
    };
    const toStringVal = (v: boolean | number | string) => {
      if (typeof v === 'boolean') return v ? 'true' : 'false';
      return String(v);
    };
    const configs = Object.entries(newConfig || {}).map(([k, v]) => ({
      config_key: keyMap[k] || k,
      config_value: toStringVal(v),
    }));
    const res = await api.post<unknown, ApiResponse>('/config/batch', { configs });
    return { data: res?.results || [] };
  },
  updateProfile: async (data: Partial<User>) => {
    const res = await api.put<unknown, ApiResponse<User>>('/users/profile', data);
    return { data: res?.user };
  },
};

// 共享API
export const shareAPI = {
  getRoles: () => api.get<unknown, ApiResponse>('/shares/roles'),
  getGroups: () => api.get<unknown, ApiResponse>('/shares/groups'),
  createGroup: (data: { name: string; description?: string }) =>
    api.post<unknown, ApiResponse>('/shares/groups', data),
  deleteGroup: (groupId: number) => api.delete<unknown, ApiResponse>(`/shares/groups/${groupId}`),
  leaveGroup: (groupId: number) => api.post<unknown, ApiResponse>(`/shares/groups/${groupId}/leave`),
  getMembers: (groupId: number) => api.get<unknown, ApiResponse>(`/shares/groups/${groupId}/members`),
  removeMember: (groupId: number, memberId: number) =>
    api.delete<unknown, ApiResponse>(`/shares/groups/${groupId}/members/${memberId}`),
  createInvite: (groupId: number, data: { role: string; expires_in_days?: number; invitee_account?: string }) =>
    api.post<unknown, ApiResponse>(`/shares/groups/${groupId}/invites`, data),
  getInvites: () => api.get<unknown, ApiResponse>('/shares/invites'),
  acceptInvite: (id: number) => api.post<unknown, ApiResponse>(`/shares/invites/${id}/accept`),
  declineInvite: (id: number) => api.post<unknown, ApiResponse>(`/shares/invites/${id}/decline`),
  cancelInvite: (id: number) => api.delete<unknown, ApiResponse>(`/shares/invites/${id}`),
  getMemberHealthRecords: (groupId: number, memberId: number, params?: PaginationParams) =>
    api.get<unknown, ApiResponse>(`/shares/groups/${groupId}/members/${memberId}/health-records`, { params }),
  getMemberSleepRecords: (groupId: number, memberId: number, params?: PaginationParams) =>
    api.get<unknown, ApiResponse>(`/shares/groups/${groupId}/members/${memberId}/sleep-records`, { params }),
  getMemberMealRecords: (groupId: number, memberId: number, params?: PaginationParams) =>
    api.get<unknown, ApiResponse>(`/shares/groups/${groupId}/members/${memberId}/meal-records`, { params }),
  getMemberBiochemicalTests: (groupId: number, memberId: number, params?: PaginationParams) =>
    api.get<unknown, ApiResponse>(`/shares/groups/${groupId}/members/${memberId}/biochemical-tests`, { params }),
};

// 管理员用户API
export const adminUserAPI = {
  getUsers: (params?: PaginationParams) => api.get<unknown, ApiResponse>('/users/admin/users', { params }),
  getUser: (id: number) => api.get<unknown, ApiResponse>(`/users/admin/users/${id}`),
  getUserHealthRecords: (id: number, params?: PaginationParams) =>
    api.get<unknown, ApiResponse>(`/users/admin/users/${id}/health-records`, { params }),
  getUserSleepRecords: (id: number, params?: PaginationParams) =>
    api.get<unknown, ApiResponse>(`/users/admin/users/${id}/sleep-records`, { params }),
  getUserMealRecords: (id: number, params?: PaginationParams) =>
    api.get<unknown, ApiResponse>(`/users/admin/users/${id}/meal-records`, { params }),
  getUserBiochemicalTests: (id: number, params?: PaginationParams) =>
    api.get<unknown, ApiResponse>(`/users/admin/users/${id}/biochemical-tests`, { params }),
  getUserAiAnalyses: (id: number, params?: PaginationParams) =>
    api.get<unknown, ApiResponse>(`/users/admin/users/${id}/ai-analyses`, { params }),
  banUser: (id: number, data: { reason: string }) =>
    api.post<unknown, ApiResponse>(`/users/admin/users/${id}/ban`, data),
  unbanUser: (id: number) => api.post<unknown, ApiResponse>(`/users/admin/users/${id}/unban`),
};

// 管理员分析API
export const adminAnalyticsAPI = {
  getUsage: (params?: { start_date?: string; end_date?: string }) =>
    api.get<unknown, ApiResponse>('/admin/analytics/usage', { params }),
};

// 提醒API
export const reminderAPI = {
  createSetting: (data: Record<string, unknown>) => api.post<unknown, ApiResponse>('/reminders/settings', data),
  getSettings: (params?: PaginationParams) => api.get<unknown, ApiResponse>('/reminders/settings', { params }),
  getSetting: (id: number) => api.get<unknown, ApiResponse>(`/reminders/settings/${id}`),
  updateSetting: (id: number, data: Record<string, unknown>) =>
    api.put<unknown, ApiResponse>(`/reminders/settings/${id}`, data),
  deleteSetting: (id: number) => api.delete<unknown, ApiResponse>(`/reminders/settings/${id}`),
  toggleSetting: (id: number) => api.patch<unknown, ApiResponse>(`/reminders/settings/${id}/toggle`),
  getActiveSettings: () => api.get<unknown, ApiResponse>('/reminders/active'),
  getReminders: async () => {
    const data = await api.get<unknown, ApiResponse>('/reminders/settings');
    const labelMap: Record<string, string> = {
      health_record: '健康记录',
      meal: '用餐',
      sleep: '睡眠',
      biochemical_test: '生化检查',
      custom: '自定义',
    };
    const normalizeType = (t: string) => {
      if (t === 'meal') return 'meal_record';
      if (t === 'sleep') return 'sleep_record';
      return t;
    };
    const items = ((data?.settings || []) as Record<string, unknown>[]).map((s) => ({
      id: s.id as number,
      title: (s.message_template || `${labelMap[s.reminder_type as string] || '提醒'}`) as string,
      description: (s.message_template || '') as string,
      type: normalizeType(s.reminder_type as string),
      time: s.reminder_time as string,
      enabled: !!s.is_enabled,
      daysOfWeek: typeof s.days_of_week === 'string' && (s.days_of_week as string).length > 0
        ? (s.days_of_week as string).split(',').map(x => parseInt(x, 10)).filter(n => Number.isInteger(n))
        : []
    }));
    return { data: items };
  },
  createReminder: (values: { type: string; time: string; enabled: boolean; title?: string; description?: string; frequency_days?: number; daysOfWeek?: number[] }) => {
    const toBackendType = (t: string) => {
      if (t === 'meal_record') return 'meal';
      if (t === 'sleep_record') return 'sleep';
      return t;
    };
    const payload = {
      reminder_type: toBackendType(values.type),
      reminder_time: values.time,
      is_enabled: !!values.enabled,
      message_template: values.title || values.description || '',
      frequency_days: values.frequency_days || 1,
      days_of_week: values.daysOfWeek,
    };
    return api.post<unknown, ApiResponse>('/reminders/settings', payload);
  },
  updateReminder: (id: number, values: { type: string; time: string; enabled: boolean; title?: string; description?: string; frequency_days?: number; daysOfWeek?: number[] }) => {
    const toBackendType = (t: string) => {
      if (t === 'meal_record') return 'meal';
      if (t === 'sleep_record') return 'sleep';
      return t;
    };
    const payload = {
      reminder_type: toBackendType(values.type),
      reminder_time: values.time,
      is_enabled: !!values.enabled,
      message_template: values.title || values.description || '',
      frequency_days: values.frequency_days || 1,
      days_of_week: values.daysOfWeek,
    };
    return api.put<unknown, ApiResponse>(`/reminders/settings/${id}`, payload);
  },
  deleteReminder: (id: number) => api.delete<unknown, ApiResponse>(`/reminders/settings/${id}`),
};

// Webhook API
export const webhookAPI = {
  testConnection: (data: { webhook_url: string }) => api.post<unknown, ApiResponse>('/webhook/test', data),
  sendTestMessage: () => api.post<unknown, ApiResponse>('/webhook/send-test'),
  sendReminder: (data: Record<string, unknown>) => api.post<unknown, ApiResponse>('/webhook/send-reminder', data),
  sendAnalysis: (data: Record<string, unknown>) => api.post<unknown, ApiResponse>('/webhook/send-analysis', data),
  sendStats: (data: Record<string, unknown>) => api.post<unknown, ApiResponse>('/webhook/send-stats', data),
  getStatus: () => api.get<unknown, ApiResponse>('/webhook/status'),
  getWebhooks: async () => {
    const cfgRes = await api.get<unknown, ApiResponse>('/config');
    const cfg = (cfgRes?.configs || {}) as Record<string, { value: string; description?: string }>;
    const url = cfg['wechat_webhook_url']?.value;
    const eventsRaw = cfg['wechat_webhook_events']?.value;
    const enabledRaw = cfg['wechat_webhook_enabled']?.value;
    const enabled = enabledRaw === undefined ? true : String(enabledRaw).toLowerCase() === 'true';
    let events: string[] = [];
    if (typeof eventsRaw === 'string' && eventsRaw.length > 0) {
      try { events = JSON.parse(eventsRaw); } catch {
        events = eventsRaw.split(',').map(s => s.trim()).filter(Boolean);
      }
    }
    if (url) {
      return { data: [{ id: 1, name: '微信Webhook', url, enabled, events }] };
    }
    return { data: [] };
  },
  createWebhook: async (values: { name: string; url: string; enabled: boolean; events: string[] }) => {
    const configs = [
      { config_key: 'wechat_webhook_url', config_value: values.url, description: values.name },
      { config_key: 'wechat_webhook_enabled', config_value: values.enabled ? 'true' : 'false', description: 'Webhook启用' },
      { config_key: 'wechat_webhook_events', config_value: JSON.stringify(values.events || []), description: 'Webhook事件' },
    ];
    return api.post<unknown, ApiResponse>('/config/batch', { configs });
  },
  updateWebhook: async (id: number, values: { name: string; url: string; enabled: boolean; events: string[] }) => {
    const configs = [
      { config_key: 'wechat_webhook_url', config_value: values.url, description: values.name },
      { config_key: 'wechat_webhook_enabled', config_value: values.enabled ? 'true' : 'false', description: 'Webhook启用' },
      { config_key: 'wechat_webhook_events', config_value: JSON.stringify(values.events || []), description: 'Webhook事件' },
    ];
    return api.post<unknown, ApiResponse>('/config/batch', { configs });
  },
  deleteWebhook: (id: number) => api.delete<unknown, ApiResponse>('/config/wechat_webhook_url'),
  testWebhook: async (id: number) => {
    const res = await api.get<unknown, ApiResponse>('/config/wechat_webhook_url');
    const url = res?.config?.value;
    if (!url) {
      throw new Error('未配置Webhook地址');
    }
    return api.post<unknown, ApiResponse>('/webhook/test', { webhook_url: url });
  },
};

// 数据导出API
export const exportAPI = {
  exportHealth: (params?: { start_date?: string; end_date?: string; format?: 'csv' | 'json' }) => {
    return api.get('/export/health', { params, responseType: 'blob' });
  },
  exportSleep: (params?: { start_date?: string; end_date?: string; format?: 'csv' | 'json' }) => {
    return api.get('/export/sleep', { params, responseType: 'blob' });
  },
  exportMeals: (params?: { start_date?: string; end_date?: string; format?: 'csv' | 'json' }) => {
    return api.get('/export/meals', { params, responseType: 'blob' });
  },
  exportBiochemical: (params?: { start_date?: string; end_date?: string; format?: 'csv' | 'json' }) => {
    return api.get('/export/biochemical', { params, responseType: 'blob' });
  },
  exportAll: (params?: { format?: 'csv' | 'json' }) => {
    return api.get('/export/all', { params, responseType: 'blob' });
  },
};

export default api;