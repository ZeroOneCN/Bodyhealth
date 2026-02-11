import React, { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic, Table, Tag, Typography, message } from 'antd';
import dayjs from 'dayjs';
import { adminAnalyticsAPI } from '../utils/api';

const { Title, Text } = Typography;

const featureLabelMap = {
  health_records: '健康记录',
  sleep_records: '睡眠记录',
  meal_records: '饮食记录',
  biochemical_tests: '生化检查',
  ai_analyses: 'AI分析'
};

const AdminAnalytics = () => {
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState({
    users: 0,
    health_records: 0,
    sleep_records: 0,
    meal_records: 0,
    biochemical_tests: 0,
    ai_analyses: 0
  });
  const [topFeature, setTopFeature] = useState({ key: 'health_records', count: 0 });
  const [users, setUsers] = useState([]);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await adminAnalyticsAPI.getUsage();
      setSummary(res?.summary || summary);
      setTopFeature(res?.top_feature || topFeature);
      setUsers(Array.isArray(res?.users) ? res.users : []);
    } catch (e) {
      message.error('加载分析数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 80 },
    { title: '用户名', dataIndex: 'username', width: 120, ellipsis: true },
    { title: '姓名', dataIndex: 'name', width: 120, ellipsis: true },
    { title: '邮箱', dataIndex: 'email', width: 180, ellipsis: true },
    { title: '手机号', dataIndex: 'phone', width: 140 },
    { title: '健康', dataIndex: 'health_records', width: 90 },
    { title: '睡眠', dataIndex: 'sleep_records', width: 90 },
    { title: '饮食', dataIndex: 'meal_records', width: 90 },
    { title: '生化', dataIndex: 'biochemical_tests', width: 90 },
    { title: 'AI', dataIndex: 'ai_analyses', width: 90 },
    {
      title: '注册时间',
      dataIndex: 'created_at',
      width: 150,
      render: (value) => (value ? dayjs(value).format('YYYY-MM-DD') : '-')
    }
  ];
  const statCardStyle = { height: 120 };
  const statBodyStyle = { height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' };

  return (
    <Card>
      <div style={{ marginBottom: 16 }}>
        <Title level={4} style={{ margin: 0 }}>用户使用分析</Title>
        <Text type="secondary">统计各功能使用次数与用户使用情况</Text>
      </div>

      <Row gutter={[12, 12]}>
        <Col xs={12} sm={12} md={8} lg={6}>
          <Card style={statCardStyle} bodyStyle={statBodyStyle}>
            <Statistic title="注册用户" value={summary.users} />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={8} lg={6}>
          <Card style={statCardStyle} bodyStyle={statBodyStyle}>
            <Statistic title="健康记录" value={summary.health_records} />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={8} lg={6}>
          <Card style={statCardStyle} bodyStyle={statBodyStyle}>
            <Statistic title="睡眠记录" value={summary.sleep_records} />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={8} lg={6}>
          <Card style={statCardStyle} bodyStyle={statBodyStyle}>
            <Statistic title="饮食记录" value={summary.meal_records} />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={8} lg={6}>
          <Card style={statCardStyle} bodyStyle={statBodyStyle}>
            <Statistic title="生化检查" value={summary.biochemical_tests} />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={8} lg={6}>
          <Card style={statCardStyle} bodyStyle={statBodyStyle}>
            <Statistic title="AI分析" value={summary.ai_analyses} />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={8} lg={6}>
          <Card style={statCardStyle} bodyStyle={statBodyStyle}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Text type="secondary">使用最多功能</Text>
              <Tag color="blue" style={{ width: 'fit-content' }}>
                {featureLabelMap[topFeature.key] || topFeature.key}
              </Tag>
            </div>
          </Card>
        </Col>
      </Row>

      <Card style={{ marginTop: 16 }} loading={loading}>
        <Table
          rowKey="id"
          size="small"
          dataSource={users}
          columns={columns}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 'max-content' }}
        />
      </Card>
    </Card>
  );
};

export default AdminAnalytics;
