// @ts-nocheck
import React, { useState, useEffect, useMemo } from 'react';
import ReactECharts from 'echarts-for-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { LineChart, BarChart3, AreaChart, Calendar, Loader2 } from 'lucide-react';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';

interface ChartDataItem {
  date: string;
  value: number;
  type: string;
  unit?: string;
}

interface HealthTrendChartProps {
  data?: ChartDataItem[];
  loading?: boolean;
  title?: string;
  type?: string;
}

const HealthTrendChart: React.FC<HealthTrendChartProps> = ({
  data,
  loading,
  title,
  type = 'health'
}) => {
  const [chartType, setChartType] = useState<string>('line');
  const [startDate, setStartDate] = useState<Dayjs>(dayjs().subtract(30, 'day'));
  const [endDate, setEndDate] = useState<Dayjs>(dayjs());

  const filteredData = useMemo(() => {
    if (!data || data.length === 0) return [];
    return data.filter(item => {
      const itemDate = dayjs(item.date);
      return itemDate.isAfter(startDate) && itemDate.isBefore(endDate.add(1, 'day'));
    });
  }, [data, startDate, endDate]);

  const types = useMemo(() => {
    return [...new Set(filteredData.map(item => item.type))];
  }, [filteredData]);

  const getEChartsOption = () => {
    const baseOption = {
      tooltip: {
        trigger: 'axis' as const,
        formatter: (params: any) => {
          if (!params || params.length === 0) return '';
          const date = params[0].axisValue;
          let content = `<div style="font-weight: bold; margin-bottom: 4px;">${date}</div>`;
          params.forEach((param: any) => {
            const data = param.data;
            content += `<div style="display: flex; align-items: center; gap: 8px;">
              <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background: ${param.color};"></span>
              <span>${param.seriesName}: ${data.value} ${data.unit || ''}</span>
            </div>`;
          });
          return content;
        }
      },
      legend: {
        data: types,
        top: 0,
      },
      grid: {
        left: '3%',
        right: '4%',
        bottom: '3%',
        containLabel: true,
      },
      xAxis: {
        type: 'category' as const,
        boundaryGap: chartType !== 'line',
        data: [...new Set(filteredData.map(item => item.date))].sort(),
      },
      yAxis: {
        type: 'value' as const,
      },
    };

    const seriesByType: Record<string, any[]> = {};
    filteredData.forEach(item => {
      if (!seriesByType[item.type]) {
        seriesByType[item.type] = [];
      }
      seriesByType[item.type].push({
        date: item.date,
        value: item.value,
        unit: item.unit,
      });
    });

    const sortedDates = [...new Set(filteredData.map(item => item.date))].sort();

    const series = types.map(typeName => {
      const typeData = seriesByType[typeName] || [];
      const dataMap = new Map(typeData.map(d => [d.date, d]));
      
      const seriesData = sortedDates.map(date => {
        const d = dataMap.get(date);
        return {
          value: d?.value ?? 0,
          unit: d?.unit ?? '',
        };
      });

      const baseSeries = {
        name: typeName,
        type: chartType === 'bar' ? 'bar' : chartType === 'area' ? 'line' : 'line',
        data: seriesData,
        smooth: true,
      };

      if (chartType === 'area') {
        return {
          ...baseSeries,
          areaStyle: {
            opacity: 0.6,
          },
        };
      }

      return baseSeries;
    });

    return {
      ...baseOption,
      series,
    };
  };

  const renderChart = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center h-[400px]">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      );
    }

    if (!filteredData || filteredData.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-[400px] text-muted-foreground">
          <div className="w-16 h-16 mb-4 rounded-full bg-muted flex items-center justify-center">
            <BarChart3 className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <p className="text-sm">暂无数据</p>
        </div>
      );
    }

    return (
      <ReactECharts
        option={getEChartsOption()}
        style={{ height: '400px', width: '100%' }}
        opts={{ renderer: 'canvas' }}
      />
    );
  };

  const chartTypeOptions = [
    { value: 'line', label: '折线图', icon: LineChart },
    { value: 'bar', label: '柱状图', icon: BarChart3 },
    { value: 'area', label: '面积图', icon: AreaChart },
  ];

  const handleQuickDateRange = (days: number) => {
    setEndDate(dayjs());
    setStartDate(dayjs().subtract(days, 'day'));
  };

  const quickDateRanges = [
    { label: '7天', days: 7 },
    { label: '30天', days: 30 },
    { label: '90天', days: 90 },
  ];

  return (
    <Card className="mb-6">
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle className="text-lg font-semibold">
            {title || '健康数据趋势'}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-3">
            {/* 图表类型选择 */}
            <Select value={chartType} onValueChange={setChartType}>
              <SelectTrigger className="w-[130px] h-8">
                <SelectValue placeholder="选择图表类型" />
              </SelectTrigger>
              <SelectContent>
                {chartTypeOptions.map(option => (
                  <SelectItem key={option.value} value={option.value}>
                    <div className="flex items-center gap-2">
                      <option.icon className="h-4 w-4" />
                      <span>{option.label}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* 快捷日期选择 */}
            <div className="flex items-center gap-1">
              {quickDateRanges.map(range => (
                <Button
                  key={range.days}
                  variant={
                    startDate.isSame(dayjs().subtract(range.days, 'day'), 'day') &&
                    endDate.isSame(dayjs(), 'day')
                      ? 'default'
                      : 'outline'
                  }
                  size="sm"
                  className="h-8 px-3 text-xs"
                  onClick={() => handleQuickDateRange(range.days)}
                >
                  {range.label}
                </Button>
              ))}
            </div>

            {/* 自定义日期范围 */}
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={startDate.format('YYYY-MM-DD')}
                onChange={(e) => setStartDate(dayjs(e.target.value))}
                className="h-8 px-2 text-sm border rounded-md bg-background"
              />
              <span className="text-muted-foreground">至</span>
              <input
                type="date"
                value={endDate.format('YYYY-MM-DD')}
                onChange={(e) => setEndDate(dayjs(e.target.value))}
                className="h-8 px-2 text-sm border rounded-md bg-background"
              />
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {renderChart()}
      </CardContent>
    </Card>
  );
};

export default HealthTrendChart;