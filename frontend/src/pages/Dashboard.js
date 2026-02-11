import React, { useState, useEffect, useCallback } from 'react';
import {
  Row,
  Col,
  Card,
  Statistic,
  Button,
  DatePicker,
  Space,
  Spin,
  Empty,
  Typography,
  Progress,
  Tag,
  Divider,
} from 'antd';
import {
  HeartOutlined,
  MoonOutlined,
  CoffeeOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  healthAPI,
  sleepAPI,
  mealAPI,
  biochemicalAPI,
  aiAPI,
} from '../utils/api';
import HealthTrendChart from '../components/HealthTrendChart';
import HealthMetricsCard from '../components/HealthMetricsCard';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const Dashboard = () => {
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState([
    dayjs().subtract(7, 'days'),
    dayjs(),
  ]);
  const [stats, setStats] = useState({
    health: null,
    sleep: null,
    meal: null,
    biochemical: null,
  });
  const [recentRecords, setRecentRecords] = useState({
    health: [],
    sleep: [],
    meal: [],
    biochemical: [],
  });
  const [chartData, setChartData] = useState({
    health: [],
    sleep: [],
    weight: [],
  });
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const navigate = useNavigate();

  // 加载统计数据
  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const days = dateRange[1].diff(dateRange[0], 'days') + 1;
      
      const [healthStats, sleepStats, mealStats] = await Promise.all([
        healthAPI.getStats(days).catch(() => null),
        sleepAPI.getStats(days).catch(() => null),
        mealAPI.getStats(days).catch(() => null),
      ]);

      setStats({
        health: healthStats,
        sleep: sleepStats,
        meal: mealStats,
        biochemical: null, // 生化检查没有统计接口
      });
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setLoading(false);
    }
  }, [dateRange]);

  // 加载图表数据
  const loadChartData = useCallback(async () => {
    try {
      const days = 30; // 获取最近30天的数据
      
      // 获取健康记录数据
      const healthResponse = await healthAPI.getList({ 
        page: 1, 
        limit: days,
        sortBy: 'recordDate',
        sortOrder: 'desc'
      }).catch(() => ({ records: [] }));
      
      // 获取睡眠记录数据
      const sleepResponse = await sleepAPI.getList({ 
        page: 1, 
        limit: days,
        sortBy: 'sleepDate',
        sortOrder: 'desc'
      }).catch(() => ({ records: [] }));

      // 转换健康数据为图表格式
      const healthChartData = [];
      const weightChartData = [];
      
      if (healthResponse.records) {
        healthResponse.records.forEach(record => {
          const date = dayjs(record.recordDate).format('YYYY-MM-DD');
          
          if (record.heartRate) {
            healthChartData.push({
              date,
              value: record.heartRate,
              type: '心率',
              unit: 'bpm'
            });
          }
          
          if (record.bloodPressureSystolic && record.bloodPressureDiastolic) {
            healthChartData.push({
              date,
              value: record.bloodPressureSystolic,
              type: '收缩压',
              unit: 'mmHg'
            });
            healthChartData.push({
              date,
              value: record.bloodPressureDiastolic,
              type: '舒张压',
              unit: 'mmHg'
            });
          }
          
          if (record.weight) {
            weightChartData.push({
              date,
              value: record.weight,
              type: '体重',
              unit: 'kg'
            });
          }
        });
      }

      // 转换睡眠数据为图表格式
      const sleepChartData = [];
      if (sleepResponse.records) {
        sleepResponse.records.forEach(record => {
          const date = dayjs(record.sleepDate).format('YYYY-MM-DD');
          
          if (record.duration) {
            sleepChartData.push({
              date,
              value: record.duration,
              type: '睡眠时长',
              unit: '小时'
            });
          }
        });
      }

      setChartData({
        health: healthChartData,
        sleep: sleepChartData,
        weight: weightChartData,
      });
    } catch (error) {
      console.error('Failed to load chart data:', error);
    }
  }, []);

  // 加载最近记录
  const loadRecentRecords = useCallback(async () => {
    try {
      const [healthRecords, sleepRecords, mealRecords, biochemicalRecords] = await Promise.all([
        healthAPI.getList({ page: 1, limit: 3 }).catch(() => ({ records: [] })),
        sleepAPI.getList({ page: 1, limit: 3 }).catch(() => ({ records: [] })),
        mealAPI.getList({ page: 1, limit: 3 }).catch(() => ({ records: [] })),
        biochemicalAPI.getList({ page: 1, limit: 3 }).catch(() => ({ records: [] })),
      ]);

      setRecentRecords({
        health: healthRecords.records || [],
        sleep: sleepRecords.records || [],
        meal: mealRecords.records || [],
        biochemical: biochemicalRecords.records || [],
      });
    } catch (error) {
      console.error('Failed to load recent records:', error);
    }
  }, []);

  // 加载最新AI分析
  const loadLatestAiAnalysis = useCallback(async () => {
    try {
      const response = await aiAPI.getList({ page: 1, limit: 1 });
      if (response.analyses && response.analyses.length > 0) {
        setAiAnalysis(response.analyses[0]);
      }
    } catch (error) {
      console.error('Failed to load AI analysis:', error);
    }
  }, []);

  useEffect(() => {
    loadStats();
    loadRecentRecords();
    loadLatestAiAnalysis();
    loadChartData();
  }, [loadStats, loadRecentRecords, loadLatestAiAnalysis, loadChartData]);

  // 渲染健康指标卡片
  const renderHealthMetrics = () => {
    if (!stats.health) return null;

    const metrics = [
      {
        title: '平均体重',
        value: stats.health.avgWeight,
        suffix: 'kg',
        color: '#1890ff',
      },
      {
        title: '平均收缩压',
        value: stats.health.avgSystolicBP,
        suffix: 'mmHg',
        color: '#52c41a',
      },
      {
        title: '平均舒张压',
        value: stats.health.avgDiastolicBP,
        suffix: 'mmHg',
        color: '#52c41a',
      },
      {
        title: '平均心率',
        value: stats.health.avgHeartRate,
        suffix: 'bpm',
        color: '#ff4d4f',
      },
      {
        title: '平均体温',
        value: stats.health.avgBodyTemperature,
        suffix: '°C',
        color: '#faad14',
      },
      {
        title: '平均血糖',
        value: stats.health.avgBloodSugar,
        suffix: 'mmol/L',
        color: '#722ed1',
      },
    ];

    return metrics.map((metric, index) => (
      <Col xs={12} sm={8} lg={4} key={index}>
        <Card size="small" className="metric-card">
          <Statistic
            title={metric.title}
            value={metric.value ? parseFloat(metric.value).toFixed(1) : 0}
            suffix={metric.suffix}
            valueStyle={{ color: metric.color, fontSize: '18px' }}
          />
        </Card>
      </Col>
    ));
  };

  // 渲染睡眠质量分布
  const renderSleepQuality = () => {
    if (!stats.sleep?.qualityDistribution) return null;

    const qualityColors = {
      excellent: '#52c41a',
      good: '#1890ff',
      fair: '#faad14',
      poor: '#ff4d4f',
    };

    const qualityLabels = {
      excellent: '优秀',
      good: '良好',
      fair: '一般',
      poor: '较差',
    };

    return Object.entries(stats.sleep.qualityDistribution).map(([quality, count]) => (
      <div key={quality} style={{ marginBottom: '8px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
          <Text>{qualityLabels[quality]}</Text>
          <Text strong>{count}次</Text>
        </div>
        <Progress
          percent={(count / stats.sleep.totalRecords) * 100}
          strokeColor={qualityColors[quality]}
          showInfo={false}
          size="small"
        />
      </div>
    ));
  };

  return (
    <div>
      {/* 页面标题和日期选择器 */}
      <div style={{ marginBottom: '24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <Title level={2} style={{ margin: 0 }}>
          健康仪表板
        </Title>
        <Space>
          <RangePicker
            value={dateRange}
            onChange={setDateRange}
            format="YYYY-MM-DD"
            allowClear={false}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/health-records')}
          >
            添加记录
          </Button>
        </Space>
      </div>

      <Spin spinning={loading}>
        {/* 健康指标卡片 */}
        <HealthMetricsCard 
          metrics={stats.health ? [
            {
              key: 'weight',
              title: '体重',
              value: stats.health.avgWeight || 0,
              unit: 'kg',
              icon: <HeartOutlined />,
              color: '#1890ff',
              normal: { min: 50, max: 80 },
              trend: stats.health.weightTrend || 0
            },
            {
              key: 'heartRate',
              title: '心率',
              value: stats.health.avgHeartRate || 0,
              unit: 'bpm',
              icon: <HeartOutlined />,
              color: '#52c41a',
              normal: { min: 60, max: 100 },
              trend: stats.health.heartRateTrend || 0
            },
            {
              key: 'bloodPressure',
              title: '血压',
              value: stats.health.avgBloodPressure ? 
                `${stats.health.avgBloodPressure.systolic}/${stats.health.avgBloodPressure.diastolic}` : 
                '120/80',
              unit: 'mmHg',
              icon: <HeartOutlined />,
              color: '#faad14',
              normal: { min: 90, max: 140 },
              trend: 0
            },
            {
              key: 'sleep',
              title: '睡眠时长',
              value: stats.sleep?.avgDuration || 0,
              unit: '小时',
              icon: <MoonOutlined />,
              color: '#722ed1',
              normal: { min: 7, max: 9 },
              trend: stats.sleep?.durationTrend || 0
            }
          ] : undefined}
          loading={loading}
        />

        {/* 数据趋势图表 */}
        <Row gutter={[24, 24]} style={{ marginTop: '24px' }}>
          <Col xs={24} lg={12}>
            <HealthTrendChart
              data={chartData.health}
              loading={loading}
              title="健康指标趋势"
              type="health"
            />
          </Col>
          <Col xs={24} lg={12}>
            <HealthTrendChart
              data={chartData.weight}
              loading={loading}
              title="体重变化趋势"
              type="weight"
            />
          </Col>
        </Row>

        <Row gutter={[24, 24]} style={{ marginTop: '24px' }}>
          <Col xs={24}>
            <HealthTrendChart
              data={chartData.sleep}
              loading={loading}
              title="睡眠时长趋势"
              type="sleep"
            />
          </Col>
        </Row>

        {/* 健康指标概览 */}
        <Card title="健康指标概览" style={{ marginBottom: '24px' }}>
          <Row gutter={[16, 16]}>
            {renderHealthMetrics()}
          </Row>
        </Card>

        <Row gutter={[24, 24]}>
          {/* 睡眠统计 */}
          <Col xs={24} lg={8}>
            <Card title="睡眠统计" extra={<MoonOutlined />}>
              {stats.sleep ? (
                <div>
                  <Statistic
                    title="平均睡眠时长"
                    value={stats.sleep.avgSleepDuration ? parseFloat(stats.sleep.avgSleepDuration).toFixed(1) : 0}
                    suffix="小时"
                    style={{ marginBottom: '16px' }}
                  />
                  <Divider />
                  <Text strong style={{ marginBottom: '12px', display: 'block' }}>睡眠质量分布</Text>
                  {renderSleepQuality()}
                </div>
              ) : (
                <Empty description="暂无睡眠数据" />
              )}
            </Card>
          </Col>

          {/* 饮食统计 */}
          <Col xs={24} lg={8}>
            <Card title="饮食统计" extra={<CoffeeOutlined />}>
              {stats.meal ? (
                <div>
                  <Statistic
                    title="日均摄入热量"
                    value={stats.meal.avgCaloriesPerDay ? parseFloat(stats.meal.avgCaloriesPerDay).toFixed(0) : 0}
                    suffix="kcal"
                    style={{ marginBottom: '16px' }}
                  />
                  <Divider />
                  <Text strong style={{ marginBottom: '12px', display: 'block' }}>用餐类型分布</Text>
                  {stats.meal.mealTypeDistribution && Object.entries(stats.meal.mealTypeDistribution).map(([type, count]) => {
                    const typeLabels = { breakfast: '早餐', lunch: '午餐', dinner: '晚餐', snack: '零食' };
                    const label = typeLabels[type] || type;
                    return (
                      <div key={type} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                        <Tag color="blue">{label}</Tag>
                        <Text>{count}次</Text>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <Empty description="暂无饮食数据" />
              )}
            </Card>
          </Col>

          {/* AI分析结果 */}
          <Col xs={24} lg={8}>
            <Card 
              title="最新AI分析" 
              extra={<Button type="link" onClick={() => navigate('/ai-analysis')}>查看更多</Button>}
            >
              {aiAnalysis ? (
                <div>
                  <Text type="secondary">
                    {dayjs(aiAnalysis.createdAt).format('YYYY-MM-DD HH:mm')}
                  </Text>
                  <div style={{ marginTop: '12px' }}>
                    <Text strong>分析类型：</Text>
                    <Tag color="green">{aiAnalysis.analysisType}</Tag>
                  </div>
                  <div style={{ marginTop: '12px' }}>
                    <Text strong>建议摘要：</Text>
                    <div style={{ marginTop: '8px', maxHeight: '120px', overflow: 'auto' }}>
                      <Text>{aiAnalysis.result?.substring(0, 200)}...</Text>
                    </div>
                  </div>
                  <Button 
                    type="primary" 
                    size="small" 
                    style={{ marginTop: '12px' }}
                    onClick={() => navigate('/ai-analysis')}
                  >
                    查看完整分析
                  </Button>
                </div>
              ) : (
                <div>
                  <Empty description="暂无AI分析" />
                  <Button 
                    type="primary" 
                    style={{ marginTop: '16px' }}
                    onClick={() => navigate('/ai-analysis')}
                  >
                    开始AI分析
                  </Button>
                </div>
              )}
            </Card>
          </Col>
        </Row>

        {/* 最近记录 */}
        <Row gutter={[24, 24]} style={{ marginTop: '24px' }}>
          <Col xs={24} lg={12}>
            <Card 
              title="最近健康记录" 
              extra={<Button type="link" onClick={() => navigate('/health-records')}>查看全部</Button>}
            >
              {recentRecords.health.length > 0 ? (
                recentRecords.health.map((record, index) => (
                  <div key={record.id} style={{ marginBottom: index < recentRecords.health.length - 1 ? '12px' : 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text strong>{dayjs(record.recordDate).format('MM-DD')}</Text>
                      <Space>
                        {record.weight && <Text>体重: {record.weight}kg</Text>}
                        {record.heartRate && <Text>心率: {record.heartRate}bpm</Text>}
                      </Space>
                    </div>
                    {index < recentRecords.health.length - 1 && <Divider style={{ margin: '8px 0' }} />}
                  </div>
                ))
              ) : (
                <Empty description="暂无健康记录" />
              )}
            </Card>
          </Col>

          <Col xs={24} lg={12}>
            <Card 
              title="最近睡眠记录" 
              extra={<Button type="link" onClick={() => navigate('/sleep-records')}>查看全部</Button>}
            >
              {recentRecords.sleep.length > 0 ? (
                recentRecords.sleep.map((record, index) => (
                  <div key={record.id} style={{ marginBottom: index < recentRecords.sleep.length - 1 ? '12px' : 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text strong>{dayjs(record.sleepDate).format('MM-DD')}</Text>
                      <Space>
                        <Text>时长: {record.duration}h</Text>
                        <Tag color={record.quality === 'excellent' ? 'green' : record.quality === 'good' ? 'blue' : record.quality === 'fair' ? 'orange' : 'red'}>
                          {record.quality === 'excellent' ? '优秀' : record.quality === 'good' ? '良好' : record.quality === 'fair' ? '一般' : '较差'}
                        </Tag>
                      </Space>
                    </div>
                    {index < recentRecords.sleep.length - 1 && <Divider style={{ margin: '8px 0' }} />}
                  </div>
                ))
              ) : (
                <Empty description="暂无睡眠记录" />
              )}
            </Card>
          </Col>
        </Row>
      </Spin>
    </div>
  );
};

export default Dashboard;
