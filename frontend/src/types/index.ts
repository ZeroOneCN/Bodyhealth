// 用户相关类型
export interface User {
  id: number;
  username: string;
  name?: string;
  email?: string;
  phone?: string;
  avatar?: string;
  is_admin: boolean;
  gender?: 'male' | 'female' | 'other';
  birth_date?: string;
  height?: number;
  created_at?: string;
  updated_at?: string;
  email_prompt_dismissed_at?: string;
}

// 睡眠质量类型
export type SleepQuality = 'excellent' | 'good' | 'fair' | 'poor';

// 健康记录类型
export interface HealthRecord {
  id: number;
  recordDate: string;
  weight?: number;
  height?: number;
  waistCircumference?: number;
  hipCircumference?: number;
  bodyFatPercentage?: number;
  heartRate?: number;
  systolicBP?: number;
  diastolicBP?: number;
  bodyTemperature?: number;
  bloodSugar?: number;
  steps?: number;
  waterIntake?: number;
  calories?: number;
  notes?: string;
}

// 睡眠记录类型
export interface SleepRecord {
  id: number;
  sleepDate: string;
  bedTime: string;
  wakeTime: string;
  duration: number;
  quality: SleepQuality;
  deepSleep?: number;
  lightSleep?: number;
  notes?: string;
}

// 用餐类型
export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

// 用餐记录类型
export interface MealRecord {
  id: number;
  mealDate: string;
  mealType: MealType;
  mealTime?: string;
  foodName: string;
  foodDescription?: string;
  calories?: number;
  protein?: number;
  carbohydrates?: number;
  fat?: number;
  notes?: string;
}

// 生化检查状态
export type BiochemicalStatus = 'normal' | 'abnormal' | 'unknown';

// 生化检查记录类型
export interface BiochemicalRecord {
  id: number;
  testDate: string;
  testType: string;
  testName: string;
  testValue?: number | string;
  value?: number | string;
  unit?: string;
  referenceRange?: string;
  status?: BiochemicalStatus;
  isNormal?: boolean;
  notes?: string;
}

// AI分析记录类型
export interface AIAnalysis {
  id: number;
  title: string;
  type: string;
  createdAt: string;
  healthScore: number;
  summary: string;
  suggestions: string[];
  risks?: string[];
  preventiveMeasures?: string[];
  dataSummary?: Record<string, unknown>;
  dataSource?: string;
}

// 分页参数
export interface PaginationParams {
  page?: number;
  limit?: number;
  startDate?: string;
  endDate?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  keyword?: string;
}

// 分页响应
export interface PaginationResponse {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// API响应类型
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  records?: T[];
  tests?: T[];
  analyses?: T[];
  pagination?: PaginationResponse;
  total?: number;
  user?: User;
  users?: User[];
  stats?: Record<string, unknown>;
}

// 统计数据类型
export interface HealthStats {
  totalRecords: number;
  avgWeight: number;
  avgBloodPressure: {
    systolic: number;
    diastolic: number;
  };
  avgHeartRate: number;
  avgBodyTemperature: number;
  avgBloodSugar: number;
  weightTrend: number;
  heartRateTrend: number;
  weightChange?: number;
  averageWeight?: number;
  averageHeartRate?: number;
  averageBloodPressure?: {
    systolic: number;
    diastolic: number;
  };
  averageBodyTemperature?: number;
  averageBloodSugar?: number;
}

export interface SleepStats {
  totalRecords: number;
  avgSleepDuration: number;
  avgDuration: number;
  qualityDistribution: {
    excellent: number;
    good: number;
    fair: number;
    poor: number;
  };
  durationTrend: number;
}

export interface MealStats {
  totalRecords: number;
  avgCaloriesPerDay: number;
  mealTypeDistribution: {
    breakfast: number;
    lunch: number;
    dinner: number;
    snack: number;
  };
  totalCalories: number;
}

// 分享相关类型
export interface ShareGroup {
  id: number;
  name: string;
  description?: string;
  created_at: string;
  member_count?: number;
  owner_id?: number;
}

export interface ShareMember {
  id: number;
  user_id: number;
  group_id: number;
  role: 'owner' | 'admin' | 'member';
  joined_at: string;
  user?: User;
}

// 提醒相关类型
export interface Reminder {
  id: number;
  type: string;
  title: string;
  message: string;
  time: string;
  enabled: boolean;
  created_at: string;
}

// Webhook 类型
export interface Webhook {
  id: number;
  name: string;
  url: string;
  events: string[];
  enabled: boolean;
  created_at: string;
}

// 系统配置类型
export interface SystemConfig {
  ai_analysis_enabled: boolean;
  auto_analysis_interval: number;
  data_retention_days: number;
  notification_enabled: boolean;
  ai_daily_limit?: number;
  ai_nutrition_daily_limit?: number;
  deepseek_api_url?: string;
  deepseek_api_key?: string;
}

// 模板类型
export interface Template {
  id: number;
  name: string;
  type: string;
  content: string;
  created_at: string;
  updated_at?: string;
}

// 单位类型
export interface Unit {
  id: number;
  name: string;
  symbol: string;
  category: string;
  is_default?: boolean;
}