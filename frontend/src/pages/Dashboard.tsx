import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  Heart,
  Activity,
  Moon,
  Utensils,
  Droplets,
  TrendingUp,
  TrendingDown,
  ChevronRight,
  Target,
  Zap,
  Calendar,
} from 'lucide-react';
import { getUser } from '@/utils/auth';
import { healthAPI, sleepAPI, mealAPI, aiAPI } from '@/utils/api';
import type { User, HealthRecord, SleepRecord, MealRecord, AIAnalysis, HealthStats, SleepStats, MealStats } from '@/types';
import HealthTrendChart from '@/components/HealthTrendChart';

interface StatCardProps {
  title: string;
  value: string;
  unit?: string;
  change?: number;
  icon: React.ReactNode;
  color: string;
  bgColor: string;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, unit, change, icon, color, bgColor }) => (
  <Card className="relative overflow-hidden border-0 shadow-sm hover:shadow-md transition-shadow">
    <div className={`absolute top-0 right-0 w-24 h-24 ${bgColor} rounded-full -translate-y-8 translate-x-8 opacity-50`} />
    <CardContent className="p-6">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{title}</p>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-bold">{value}</span>
            {unit && <span className="text-sm text-muted-foreground">{unit}</span>}
          </div>
          {change !== undefined && (
            <div className={`flex items-center gap-1 text-sm ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {change >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
              <span>{Math.abs(change)}%</span>
            </div>
          )}
        </div>
        <div className={`p-3 rounded-xl ${bgColor}`}>
          <div className={color}>{icon}</div>
        </div>
      </div>
    </CardContent>
  </Card>
);

interface QuickActionProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  color: string;
  onClick: () => void;
}

const QuickAction: React.FC<QuickActionProps> = ({ title, description, icon, color, onClick }) => (
  <Card
    className="cursor-pointer hover:shadow-md transition-all hover:scale-[1.02] border-0 shadow-sm"
    onClick={onClick}
  >
    <CardContent className="p-4 flex items-center gap-4">
      <div className={`p-3 rounded-xl ${color}`}>
        {icon}
      </div>
      <div className="flex-1">
        <h3 className="font-medium">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <ChevronRight className="w-5 h-5 text-muted-foreground" />
    </CardContent>
  </Card>
);

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const user = getUser() as User | null;
  const [loading, setLoading] = useState(true);

  // 真实数据状态
  const [healthData, setHealthData] = useState<HealthRecord | null>(null);
  const [sleepData, setSleepData] = useState<SleepRecord | null>(null);
  const [mealData, setMealData] = useState<MealRecord[]>([]);
  const [healthStats, setHealthStats] = useState<HealthStats | null>(null);
  const [sleepStats, setSleepStats] = useState<SleepStats | null>(null);
  const [mealStats, setMealStats] = useState<MealStats | null>(null);
  const [latestAnalysis, setLatestAnalysis] = useState<AIAnalysis | null>(null);
  const [trendData, setTrendData] = useState<{ date: string; value: number; type: string; unit?: string }[]>([]);
  const [trendLoading, setTrendLoading] = useState(false);

  useEffect(() => {
    const fetchAllData = async () => {
      try {
        // 并行获取所有数据
        const [healthRes, sleepRes, mealRes, healthStatsRes, sleepStatsRes, mealStatsRes, aiRes] = await Promise.all([
          healthAPI.getRecords({ limit: 1 }).catch(() => null),
          sleepAPI.getRecords({ limit: 1 }).catch(() => null),
          mealAPI.getRecords({ limit: 10 }).catch(() => null),
          healthAPI.getStats().catch(() => null),
          sleepAPI.getStats().catch(() => null),
          mealAPI.getStats().catch(() => null),
          aiAPI.getAnalyses({ limit: 1 }).catch(() => null),
        ]);

        if (healthRes?.records?.length > 0) {
          setHealthData(healthRes.records[0]);
        }
        if (sleepRes?.records?.length > 0) {
          setSleepData(sleepRes.records[0]);
        }
        if (mealRes?.records?.length > 0) {
          setMealData(mealRes.records);
        }
        if (healthStatsRes) {
          setHealthStats(healthStatsRes);
        }
        if (sleepStatsRes) {
          setSleepStats(sleepStatsRes);
        }
        if (mealStatsRes) {
          setMealStats(mealStatsRes);
        }
        if (aiRes?.data?.analyses?.length > 0) {
          setLatestAnalysis(aiRes.data.analyses[0]);
        }
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchAllData();
  }, []);

  // 获取趋势数据
  useEffect(() => {
    const fetchTrendData = async () => {
      setTrendLoading(true);
      try {
        const endDate = new Date().toISOString().slice(0, 10);
        const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

        const [healthRes, sleepRes] = await Promise.all([
          healthAPI.getRecords({ limit: 100, startDate, endDate }).catch(() => ({ records: [] })),
          sleepAPI.getRecords({ limit: 100, startDate, endDate }).catch(() => ({ records: [] })),
        ]);

        const trendItems: { date: string; value: number; type: string; unit?: string }[] = [];

        // 处理健康数据
        (healthRes.records || []).forEach((record: HealthRecord) => {
          if (record.weight) {
            trendItems.push({ date: record.recordDate, value: record.weight, type: '体重', unit: 'kg' });
          }
          if (record.heartRate) {
            trendItems.push({ date: record.recordDate, value: record.heartRate, type: '心率', unit: 'bpm' });
          }
          if (record.systolicBP) {
            trendItems.push({ date: record.recordDate, value: record.systolicBP, type: '收缩压', unit: 'mmHg' });
          }
          if (record.bloodSugar) {
            trendItems.push({ date: record.recordDate, value: record.bloodSugar, type: '血糖', unit: 'mmol/L' });
          }
        });

        // 处理睡眠数据
        (sleepRes.records || []).forEach((record: SleepRecord) => {
          if (record.duration) {
            trendItems.push({ date: record.sleepDate, value: record.duration, type: '睡眠时长', unit: '小时' });
          }
        });

        setTrendData(trendItems);
      } catch (error) {
        console.error('Failed to fetch trend data:', error);
      } finally {
        setTrendLoading(false);
      }
    };

    fetchTrendData();
  }, []);

  // 计算今日卡路里
  const todayCalories = mealStats?.totalCalories || 0;
  
  // 计算睡眠时长 - 确保转换为数字
  const sleepDuration = Number(sleepData?.duration || sleepStats?.avgDuration || 0);
  
  // 计算体重变化
  const weightChange = healthStats?.weightChange || 0;

  // 获取问候语
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 6) return '夜深了';
    if (hour < 12) return '早上好';
    if (hour < 14) return '中午好';
    if (hour < 18) return '下午好';
    return '晚上好';
  };

  // 计算健康评分 - 优先使用 AI 分析的评分
  const calculateHealthScore = () => {
    // 如果有 AI 分析的评分，直接使用
    if (latestAnalysis?.healthScore && latestAnalysis.healthScore > 0) {
      return latestAnalysis.healthScore;
    }

    // 否则使用本地计算
    let score = 70;
    
    // 睡眠评分
    if (sleepDuration >= 7 && sleepDuration <= 9) score += 10;
    else if (sleepDuration >= 6) score += 5;
    
    // 体重稳定性
    if (Math.abs(weightChange) < 1) score += 10;
    else if (Math.abs(weightChange) < 2) score += 5;

    // 饮食记录
    if (mealData.length > 0) score += 10;
    
    return Math.min(100, score);
  };

  const healthScore = calculateHealthScore();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-muted-foreground">加载中...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">
          {getGreeting()}，{user?.name || '用户'}
        </h2>
        <p className="text-gray-500 mt-1">
          今天是 {new Date().toLocaleDateString('zh-CN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="最新体重"
          value={healthData?.weight?.toString() || '--'}
          unit="kg"
          change={weightChange}
          icon={<Activity className="w-6 h-6 text-blue-600" />}
          color="text-blue-600"
          bgColor="bg-blue-100"
        />
        <StatCard
          title="睡眠时长"
          value={sleepDuration > 0 ? sleepDuration.toFixed(1) : '--'}
          unit="小时"
          icon={<Moon className="w-6 h-6 text-purple-600" />}
          color="text-purple-600"
          bgColor="bg-purple-100"
        />
        <StatCard
          title="今日卡路里"
          value={todayCalories?.toString() || '0'}
          unit="kcal"
          icon={<Utensils className="w-6 h-6 text-orange-600" />}
          color="text-orange-600"
          bgColor="bg-orange-100"
        />
        <StatCard
          title="最新心率"
          value={healthData?.heartRate?.toString() || '--'}
          unit="bpm"
          icon={<Heart className="w-6 h-6 text-red-600" />}
          color="text-red-600"
          bgColor="bg-red-100"
        />
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Quick Actions */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-yellow-500" />
                快捷操作
              </CardTitle>
              <CardDescription>快速记录您的健康数据</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <QuickAction
                title="记录体重"
                description="更新今日体重数据"
                icon={<Target className="w-5 h-5 text-blue-600" />}
                color="bg-blue-100"
                onClick={() => navigate('/health-records')}
              />
              <QuickAction
                title="睡眠记录"
                description="记录昨晚睡眠情况"
                icon={<Moon className="w-5 h-5 text-purple-600" />}
                color="bg-purple-100"
                onClick={() => navigate('/sleep-records')}
              />
              <QuickAction
                title="饮食记录"
                description="记录今日饮食"
                icon={<Utensils className="w-5 h-5 text-orange-600" />}
                color="bg-orange-100"
                onClick={() => navigate('/meal-records')}
              />
              <QuickAction
                title="体检报告"
                description="上传体检报告"
                icon={<Activity className="w-5 h-5 text-green-600" />}
                color="bg-green-100"
                onClick={() => navigate('/biochemical-tests')}
              />
            </CardContent>
          </Card>

          {/* Health Goals */}
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="w-5 h-5 text-green-500" />
                健康目标
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>最新体重</span>
                  <span className="text-gray-500">
                    {healthData?.weight ? `${healthData.weight} kg` : '暂无数据'}
                  </span>
                </div>
                <Progress value={healthData?.weight ? 100 : 0} className="h-2" />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>睡眠时长 (目标8小时)</span>
                  <span className="text-gray-500">
                    {sleepDuration > 0 ? `${sleepDuration.toFixed(1)} / 8.0 小时` : '暂无数据'}
                  </span>
                </div>
                <Progress value={Math.min((sleepDuration / 8) * 100, 100)} className="h-2" />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>今日卡路里 (目标2000kcal)</span>
                  <span className="text-gray-500">
                    {todayCalories > 0 ? `${todayCalories} / 2000 kcal` : '暂无数据'}
                  </span>
                </div>
                <Progress value={Math.min((todayCalories / 2000) * 100, 100)} className="h-2" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column */}
        <div className="space-y-4">
          {/* Health Score */}
          <Card className="border-0 shadow-sm bg-blue-500 text-white">
            <CardHeader>
              <CardTitle className="text-white">健康评分</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-5xl font-bold">{healthScore}</div>
              <div className="flex items-center gap-2">
                <Badge className="bg-white/20 text-white hover:bg-white/30">
                  {healthScore >= 80 ? '优秀' : healthScore >= 60 ? '良好' : '需改善'}
                </Badge>
              </div>
              <p className="text-sm text-white/80">
                {healthScore >= 80 
                  ? '您的健康状况良好，继续保持！' 
                  : healthScore >= 60 
                    ? '健康状况正常，可以更好！' 
                    : '建议关注健康指标，保持良好习惯。'}
              </p>
            </CardContent>
          </Card>

          {/* Recent Records */}
          <Card className="border-0 shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">最近记录</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {healthData && (
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-blue-100">
                    <Activity className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">健康记录</p>
                    <p className="text-xs text-gray-500">
                      体重: {healthData.weight || '--'} kg | 心率: {healthData.heartRate || '--'} bpm
                    </p>
                  </div>
                </div>
              )}
              {sleepData && (
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-purple-100">
                    <Moon className="w-4 h-4 text-purple-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">睡眠记录</p>
                    <p className="text-xs text-gray-500">
                      时长: {sleepData.duration || '--'} 小时 | 质量: {sleepData.quality || '--'}
                    </p>
                  </div>
                </div>
              )}
              {mealData.length > 0 && (
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-full bg-orange-100">
                    <Utensils className="w-4 h-4 text-orange-600" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">饮食记录</p>
                    <p className="text-xs text-gray-500">
                      最近 {mealData.length} 条记录
                    </p>
                  </div>
                </div>
              )}
              {!healthData && !sleepData && mealData.length === 0 && (
                <div className="text-center py-4 text-gray-500">
                  <Calendar className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">暂无记录</p>
                  <p className="text-xs">开始记录您的健康数据吧</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* AI Tips */}
          <Card className="border-0 shadow-sm border-l-4 border-l-yellow-400">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Zap className="w-4 h-4 text-yellow-500" />
                AI 健康建议
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">
                {sleepDuration < 7 
                  ? '您的睡眠时间偏少，建议保证7-8小时的睡眠。' 
                  : sleepDuration > 9 
                    ? '睡眠时间过长也可能影响健康，建议保持规律作息。' 
                    : '根据您最近的健康数据，建议保持规律的运动和饮食习惯。'}
              </p>
              <Button variant="link" className="px-0 mt-2" onClick={() => navigate('/ai-analysis')}>
                查看详细分析 →
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* 健康趋势图表 */}
      <div className="mt-6">
        <HealthTrendChart
          title="健康数据趋势"
          type="health"
          data={trendData}
          loading={trendLoading}
        />
      </div>
    </div>
  );
};

export default Dashboard;