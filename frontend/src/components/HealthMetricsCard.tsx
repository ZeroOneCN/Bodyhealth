// @ts-nocheck
import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Heart,
  Zap,
  Flame,
  Eye,
  TrendingUp,
  TrendingDown
} from 'lucide-react';

interface MetricNormal {
  min: number;
  max: number;
}

interface Metric {
  key: string;
  title: string;
  value: string | number;
  unit: string;
  icon: React.ReactNode;
  color: string;
  normal?: MetricNormal;
  trend?: number;
}

interface HealthMetricsCardProps {
  metrics?: Metric[];
  loading?: boolean;
}

const HealthMetricsCard: React.FC<HealthMetricsCardProps> = ({ metrics, loading }) => {
  const getStatusColor = (value: number, normal?: MetricNormal): string => {
    if (!normal) return 'default';

    const { min, max } = normal;
    if (value < min) return 'destructive';
    if (value > max) return 'warning';
    return 'success';
  };

  const getTrendIcon = (trend: number): React.ReactNode => {
    if (trend > 0) return <TrendingUp className="w-4 h-4 text-green-500" />;
    if (trend < 0) return <TrendingDown className="w-4 h-4 text-red-500" />;
    return null;
  };

  const getProgressPercent = (value: number, normal?: MetricNormal): number => {
    if (!normal) return 0;
    const { min, max } = normal;
    const range = max - min;
    const normalizedValue = Math.max(0, Math.min(100, ((value - min) / range) * 100));
    return normalizedValue;
  };

  const defaultMetrics: Metric[] = [
    {
      key: 'bloodPressure',
      title: '血压',
      value: '120/80',
      unit: 'mmHg',
      icon: <Heart className="w-6 h-6" />,
      color: '#1890ff',
      normal: { min: 90, max: 140 },
      trend: 0
    },
    {
      key: 'heartRate',
      title: '心率',
      value: 72,
      unit: 'bpm',
      icon: <Zap className="w-6 h-6" />,
      color: '#52c41a',
      normal: { min: 60, max: 100 },
      trend: 2
    },
    {
      key: 'bloodSugar',
      title: '血糖',
      value: 5.6,
      unit: 'mmol/L',
      icon: <Flame className="w-6 h-6" />,
      color: '#faad14',
      normal: { min: 3.9, max: 6.1 },
      trend: -0.3
    },
    {
      key: 'bmi',
      title: 'BMI',
      value: 23.5,
      unit: 'kg/m²',
      icon: <Eye className="w-6 h-6" />,
      color: '#722ed1',
      normal: { min: 18.5, max: 24.9 },
      trend: 0.5
    }
  ];

  const displayMetrics = metrics || defaultMetrics;

  const getNumericValue = (value: string | number): number => {
    if (typeof value === 'string') {
      return parseFloat(value.split('/')[0]);
    }
    return value;
  };

  const getStatusText = (status: string): string => {
    switch (status) {
      case 'success': return '正常';
      case 'warning': return '偏高';
      case 'destructive': return '偏低';
      default: return '未知';
    }
  };

  const getBadgeVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case 'success': return 'default';
      case 'warning': return 'secondary';
      case 'destructive': return 'destructive';
      default: return 'outline';
    }
  };

  const getBadgeClassName = (status: string): string => {
    switch (status) {
      case 'success': return 'bg-green-500 hover:bg-green-600';
      case 'warning': return 'bg-yellow-500 hover:bg-yellow-600 text-black';
      case 'destructive': return 'bg-red-500 hover:bg-red-600';
      default: return '';
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4">
              <div className="flex items-center mb-3">
                <div className="w-6 h-6 bg-gray-200 rounded mr-2"></div>
                <div className="flex-1">
                  <div className="h-3 bg-gray-200 rounded w-16 mb-2"></div>
                  <div className="h-5 bg-gray-200 rounded w-24"></div>
                </div>
              </div>
              <div className="h-2 bg-gray-200 rounded w-full"></div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
      {displayMetrics.map((metric) => {
        const numericValue = getNumericValue(metric.value);
        const statusColor = getStatusColor(numericValue, metric.normal);

        return (
          <Card
            key={metric.key}
            className="h-full"
            style={{ borderLeft: `4px solid ${metric.color}` }}
          >
            <CardContent className="p-4">
              <div className="flex items-center mb-3">
                <div
                  className="mr-2"
                  style={{ color: metric.color }}
                >
                  {metric.icon}
                </div>
                <div className="flex-1">
                  <p className="text-sm text-gray-500 mb-1">
                    {metric.title}
                  </p>
                  <div className="flex items-center">
                    <span
                      className="text-xl font-bold"
                      style={{ color: metric.color }}
                    >
                      {metric.value}
                      <span className="text-sm font-normal ml-1">{metric.unit}</span>
                    </span>
                    {metric.trend !== undefined && (
                      <div className="ml-2">
                        {getTrendIcon(metric.trend)}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {metric.normal && (
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs text-gray-400">
                      正常范围: {metric.normal.min} - {metric.normal.max}
                    </span>
                    <Badge
                      variant={getBadgeVariant(statusColor)}
                      className={getBadgeClassName(statusColor)}
                    >
                      {getStatusText(statusColor)}
                    </Badge>
                  </div>
                  <Progress
                    value={getProgressPercent(numericValue, metric.normal)}
                    className="h-2"
                    style={{
                      backgroundColor: 'transparent'
                    }}
                  />
                  <div
                    className="h-2 rounded-full overflow-hidden bg-gray-200"
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${getProgressPercent(numericValue, metric.normal)}%`,
                        backgroundColor: metric.color
                      }}
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

export default HealthMetricsCard;