import React, { useState, useEffect } from 'react';
import { Card, Select, DatePicker, Row, Col, Spin, Empty } from 'antd';
import { Line, Bar, Area } from '@ant-design/plots';
import { LineChartOutlined, BarChartOutlined, AreaChartOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';

const { Option } = Select;
const { RangePicker } = DatePicker;

const HealthTrendChart = ({ data, loading, title, type = 'health' }) => {
  const [chartType, setChartType] = useState('line');
  const [dateRange, setDateRange] = useState([
    dayjs().subtract(30, 'day'),
    dayjs()
  ]);
  const [filteredData, setFilteredData] = useState([]);

  useEffect(() => {
    if (data && data.length > 0) {
      const filtered = data.filter(item => {
        const itemDate = dayjs(item.date);
        return itemDate.isAfter(dateRange[0]) && itemDate.isBefore(dateRange[1].add(1, 'day'));
      });
      setFilteredData(filtered);
    }
  }, [data, dateRange]);

  const getChartConfig = () => {
    const baseConfig = {
      data: filteredData,
      xField: 'date',
      yField: 'value',
      seriesField: 'type',
      smooth: true,
      animation: {
        appear: {
          animation: 'path-in',
          duration: 1000,
        },
      },
      tooltip: {
        formatter: (datum) => {
          return {
            name: datum.type,
            value: `${datum.value} ${datum.unit || ''}`,
          };
        },
      },
      legend: {
        position: 'top',
      },
      xAxis: {
        type: 'time',
        tickCount: 5,
      },
      yAxis: {
        label: {
          formatter: (v) => `${v}`,
        },
      },
    };

    switch (chartType) {
      case 'bar':
        return {
          ...baseConfig,
          isGroup: true,
          columnWidthRatio: 0.8,
        };
      case 'area':
        return {
          ...baseConfig,
          areaStyle: {
            fillOpacity: 0.6,
          },
        };
      default:
        return baseConfig;
    }
  };

  const renderChart = () => {
    if (loading) {
      return (
        <div style={{ textAlign: 'center', padding: '50px 0' }}>
          <Spin size="large" />
        </div>
      );
    }

    if (!filteredData || filteredData.length === 0) {
      return (
        <Empty
          description="暂无数据"
          style={{ padding: '50px 0' }}
        />
      );
    }

    switch (chartType) {
      case 'bar':
        return <Bar {...getChartConfig()} />;
      case 'area':
        return <Area {...getChartConfig()} />;
      default:
        return <Line {...getChartConfig()} />;
    }
  };

  const chartTypeOptions = [
    { value: 'line', label: '折线图', icon: <LineChartOutlined /> },
    { value: 'bar', label: '柱状图', icon: <BarChartOutlined /> },
    { value: 'area', label: '面积图', icon: <AreaChartOutlined /> },
  ];

  return (
    <Card
      title={title || '健康数据趋势'}
      extra={
        <Row gutter={16} align="middle">
          <Col>
            <Select
              value={chartType}
              onChange={setChartType}
              style={{ width: 120 }}
              size="small"
            >
              {chartTypeOptions.map(option => (
                <Option key={option.value} value={option.value}>
                  {option.icon} {option.label}
                </Option>
              ))}
            </Select>
          </Col>
          <Col>
            <RangePicker
              value={dateRange}
              onChange={setDateRange}
              size="small"
              format="YYYY-MM-DD"
              allowClear={false}
            />
          </Col>
        </Row>
      }
      style={{ marginBottom: 24 }}
    >
      <div style={{ height: 400 }}>
        {renderChart()}
      </div>
    </Card>
  );
};

export default HealthTrendChart;