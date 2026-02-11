import React from 'react';
import { Card, Statistic, Row, Col, Progress, Tag } from 'antd';
import { 
  HeartOutlined, 
  ThunderboltOutlined, 
  FireOutlined, 
  EyeOutlined,
  RiseOutlined,
  FallOutlined
} from '@ant-design/icons';

const HealthMetricsCard = ({ metrics, loading }) => {
  const getStatusColor = (value, normal) => {
    if (!normal) return 'default';
    
    const { min, max } = normal;
    if (value < min) return 'error';
    if (value > max) return 'warning';
    return 'success';
  };

  const getTrendIcon = (trend) => {
    if (trend > 0) return <RiseOutlined style={{ color: '#52c41a' }} />;
    if (trend < 0) return <FallOutlined style={{ color: '#ff4d4f' }} />;
    return null;
  };

  const getProgressPercent = (value, normal) => {
    if (!normal) return 0;
    const { min, max } = normal;
    const range = max - min;
    const normalizedValue = Math.max(0, Math.min(100, ((value - min) / range) * 100));
    return normalizedValue;
  };

  const defaultMetrics = [
    {
      key: 'bloodPressure',
      title: '血压',
      value: '120/80',
      unit: 'mmHg',
      icon: <HeartOutlined />,
      color: '#1890ff',
      normal: { min: 90, max: 140 },
      trend: 0
    },
    {
      key: 'heartRate',
      title: '心率',
      value: 72,
      unit: 'bpm',
      icon: <ThunderboltOutlined />,
      color: '#52c41a',
      normal: { min: 60, max: 100 },
      trend: 2
    },
    {
      key: 'bloodSugar',
      title: '血糖',
      value: 5.6,
      unit: 'mmol/L',
      icon: <FireOutlined />,
      color: '#faad14',
      normal: { min: 3.9, max: 6.1 },
      trend: -0.3
    },
    {
      key: 'bmi',
      title: 'BMI',
      value: 23.5,
      unit: 'kg/m²',
      icon: <EyeOutlined />,
      color: '#722ed1',
      normal: { min: 18.5, max: 24.9 },
      trend: 0.5
    }
  ];

  const displayMetrics = metrics || defaultMetrics;

  return (
    <Row gutter={[16, 16]}>
      {displayMetrics.map((metric) => (
        <Col xs={24} sm={12} md={6} key={metric.key}>
          <Card
            loading={loading}
            style={{ 
              borderLeft: `4px solid ${metric.color}`,
              height: '100%'
            }}
            bodyStyle={{ padding: '16px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
              <div 
                style={{ 
                  fontSize: 24, 
                  color: metric.color, 
                  marginRight: 8 
                }}
              >
                {metric.icon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>
                  {metric.title}
                </div>
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <Statistic
                    value={metric.value}
                    suffix={metric.unit}
                    valueStyle={{ 
                      fontSize: 20, 
                      fontWeight: 'bold',
                      color: metric.color
                    }}
                  />
                  {metric.trend !== undefined && (
                    <div style={{ marginLeft: 8 }}>
                      {getTrendIcon(metric.trend)}
                    </div>
                  )}
                </div>
              </div>
            </div>
            
            {metric.normal && (
              <div>
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center',
                  marginBottom: 8
                }}>
                  <span style={{ fontSize: 12, color: '#999' }}>
                    正常范围: {metric.normal.min} - {metric.normal.max}
                  </span>
                  <Tag 
                    color={getStatusColor(
                      typeof metric.value === 'string' ? 
                        parseFloat(metric.value.split('/')[0]) : 
                        metric.value, 
                      metric.normal
                    )}
                    size="small"
                  >
                    {getStatusColor(
                      typeof metric.value === 'string' ? 
                        parseFloat(metric.value.split('/')[0]) : 
                        metric.value, 
                      metric.normal
                    ) === 'success' ? '正常' : 
                     getStatusColor(
                       typeof metric.value === 'string' ? 
                         parseFloat(metric.value.split('/')[0]) : 
                         metric.value, 
                       metric.normal
                     ) === 'warning' ? '偏高' : '偏低'}
                  </Tag>
                </div>
                <Progress
                  percent={getProgressPercent(
                    typeof metric.value === 'string' ? 
                      parseFloat(metric.value.split('/')[0]) : 
                      metric.value, 
                    metric.normal
                  )}
                  strokeColor={metric.color}
                  size="small"
                  showInfo={false}
                />
              </div>
            )}
          </Card>
        </Col>
      ))}
    </Row>
  );
};

export default HealthMetricsCard;