import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Button,
  List,
  Typography,
  Space,
  message,
  Row,
  Col,
  Statistic,
  Tag,
  Modal,
  Spin,
  Empty,
  DatePicker,
  Select,
  Checkbox,
  Alert,
  Progress
} from 'antd';
import {
  RobotOutlined,
  BulbOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  HistoryOutlined,
  LineChartOutlined,
  HeartOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { aiAPI, biochemicalAPI, healthAPI, sleepAPI, mealAPI } from '../utils/api';

const { Paragraph, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const AIAnalysis = () => {
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [dateRange, setDateRange] = useState([]);
  const [analysisType, setAnalysisType] = useState('all');
  const [testDate, setTestDate] = useState(dayjs());
  const [testTypes, setTestTypes] = useState([]);
  const [testsLoading, setTestsLoading] = useState(false);
  const [selectedTestTypes, setSelectedTestTypes] = useState([]);
  const [selectedSources, setSelectedSources] = useState(['health', 'sleep', 'meal', 'biochemical']);
  const [dailyCounts, setDailyCounts] = useState({
    health: 0,
    sleep: 0,
    meal: 0,
    biochemical: 0
  });
  const [statistics, setStatistics] = useState({
    totalAnalyses: 0,
    healthScore: 0,
    riskCount: 0,
    suggestionCount: 0
  });

  // 获取AI分析列表
  const fetchAnalyses = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        startDate: dateRange[0] ? dateRange[0].format('YYYY-MM-DD') : undefined,
        endDate: dateRange[1] ? dateRange[1].format('YYYY-MM-DD') : undefined,
        type: analysisType !== 'all' ? analysisType : undefined
      };
      
      const response = await aiAPI.getAnalyses(params);
      const list = response.data.analyses || [];
      setAnalyses(list);
      
      // 更新统计信息
      const latestAnalysis = list[0];
      setStatistics({
        totalAnalyses: list.length,
        healthScore: latestAnalysis ? latestAnalysis.healthScore : 0,
        riskCount: list.reduce((sum, a) => sum + (a.risks ? a.risks.length : 0), 0),
        suggestionCount: list.reduce((sum, a) => sum + (a.suggestions ? a.suggestions.length : 0), 0)
      });
      return list;
    } catch (error) {
      message.error('获取AI分析记录失败');
      return [];
    } finally {
      setLoading(false);
    }
  }, [dateRange, analysisType]);

  useEffect(() => {
    fetchAnalyses();
  }, [fetchAnalyses]);

  const fetchDailyData = useCallback(async () => {
    if (!testDate) {
      setTestTypes([]);
      setSelectedTestTypes([]);
      setDailyCounts({
        health: 0,
        sleep: 0,
        meal: 0,
        biochemical: 0
      });
      return;
    }
    setTestsLoading(true);
    try {
      const day = testDate.format('YYYY-MM-DD');
      const [healthRes, sleepRes, mealRes, bioRes] = await Promise.all([
        healthAPI.getList({ page: 1, limit: 200, startDate: day, endDate: day }),
        sleepAPI.getList({ page: 1, limit: 200, startDate: day, endDate: day }),
        mealAPI.getList({ page: 1, limit: 200, startDate: day, endDate: day }),
        biochemicalAPI.getRecords({ page: 1, limit: 200, startDate: day, endDate: day })
      ]);
      const records = bioRes?.data?.records || [];
      const typeMap = records.reduce((acc, item) => {
        const key = item.testType || item.testName || '未知类型';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {});
      const types = Object.keys(typeMap).map((key) => ({
        type: key,
        count: typeMap[key]
      }));
      setTestTypes(types);
      setSelectedTestTypes((prev) => prev.filter((t) => types.some((item) => item.type === t)));
      setDailyCounts({
        health: healthRes?.records?.length || 0,
        sleep: sleepRes?.records?.length || 0,
        meal: mealRes?.records?.length || 0,
        biochemical: records.length
      });
    } catch (error) {
      message.error('获取当日数据失败');
    } finally {
      setTestsLoading(false);
    }
  }, [testDate]);

  useEffect(() => {
    fetchDailyData();
  }, [fetchDailyData]);

  const pollForNewAnalysis = async (previousIds) => {
    for (let i = 0; i < 5; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const refreshed = await fetchAnalyses();
      if (refreshed.some((a) => !previousIds.has(a.id))) {
        return true;
      }
    }
    return false;
  };

  const triggerAnalysis = async (payload, successText) => {
    setGenerating(true);
    const previousIds = new Set(analyses.map((a) => a.id));
    let hasError = false;
    try {
      await aiAPI.generateAnalysis(payload);
      message.success(successText);
    } catch (error) {
      hasError = true;
    } finally {
      const refreshed = await fetchAnalyses();
      let hasNew = refreshed.some((a) => !previousIds.has(a.id));
      if (!hasNew) {
        hasNew = await pollForNewAnalysis(previousIds);
      }
      if (hasError) {
        if (hasNew) {
          message.success('分析已生成，已自动刷新');
        } else {
          message.error('生成AI分析失败');
        }
      }
      setGenerating(false);
    }
  };

  // 生成新的AI分析
  const generateAnalysis = async () => {
    await triggerAnalysis({}, 'AI分析生成成功');
  };

  const generateSelectedAnalysis = async () => {
    if (!testDate) {
      message.warning('请选择检查日期');
      return;
    }
    if (selectedSources.length === 0) {
      message.warning('请勾选需要分析的数据类型');
      return;
    }
    if (selectedSources.includes('biochemical') && selectedTestTypes.length === 0) {
      message.warning('请勾选需要分析的生化检查类型');
      return;
    }
    const day = testDate.format('YYYY-MM-DD');
    await triggerAnalysis(
      {
        analysisType: 'custom',
        startDate: day,
        endDate: day,
        testTypes: selectedSources.includes('biochemical') ? selectedTestTypes : [],
        includeHealth: selectedSources.includes('health'),
        includeSleep: selectedSources.includes('sleep'),
        includeMeal: selectedSources.includes('meal'),
        includeBiochemical: selectedSources.includes('biochemical')
      },
      '指定检查类型分析生成成功'
    );
  };

  // 显示分析详情
  const showAnalysisDetail = (analysis) => {
    setSelectedAnalysis(analysis);
    setModalVisible(true);
  };

  // 获取健康评分颜色
  const getScoreColor = (score) => {
    if (score >= 80) return '#52c41a';
    if (score >= 60) return '#faad14';
    return '#ff4d4f';
  };

  // 获取分析类型标签
  const getTypeTag = (type) => {
    const typeMap = {
      daily: { color: 'blue', text: '每日分析' },
      weekly: { color: 'green', text: '每周分析' },
      monthly: { color: 'purple', text: '每月分析' },
      custom: { color: 'orange', text: '自定义分析' }
    };
    const config = typeMap[type] || { color: 'default', text: '其他' };
    return <Tag color={config.color}>{config.text}</Tag>;
  };

  // 渲染风险项目
  const renderRisks = (risks) => {
    if (!risks || risks.length === 0) {
      return <Text type="secondary">暂无风险提示</Text>;
    }
    
    return (
      <Space direction="vertical" style={{ width: '100%' }}>
        {risks.map((risk, index) => {
          const isObj = typeof risk === 'object' && risk;
          const title = isObj ? (risk.title || '风险提示') : '风险提示';
          const description = isObj ? (risk.description || '') : String(risk);
          return (
            <Alert
              key={index}
              message={title}
              description={description}
              type="warning"
              showIcon
              icon={<WarningOutlined />}
            />
          );
        })}
      </Space>
    );
  };

  // 渲染建议项目
  const renderSuggestions = (suggestions) => {
    if (!suggestions || suggestions.length === 0) {
      return <Text type="secondary">暂无建议</Text>;
    }
    
    return (
      <Space direction="vertical" style={{ width: '100%' }}>
        {suggestions.map((p, idx) => (
          <Paragraph key={idx} style={{ marginBottom: 8 }}>{p}</Paragraph>
        ))}
      </Space>
    );
  };

  const toggleTestType = (type, checked) => {
    setSelectedTestTypes((prev) => {
      if (checked) {
        return Array.from(new Set([...prev, type]));
      }
      return prev.filter((item) => item !== type);
    });
  };

  const selectAllTests = () => {
    setSelectedTestTypes(testTypes.map((t) => t.type));
  };

  const clearAllTests = () => {
    setSelectedTestTypes([]);
  };

  const toggleSource = (key, checked) => {
    setSelectedSources((prev) => {
      if (checked) {
        return Array.from(new Set([...prev, key]));
      }
      return prev.filter((item) => item !== key);
    });
  };

  const sourceOptions = [
    { key: 'health', label: '健康记录', count: dailyCounts.health },
    { key: 'sleep', label: '睡眠记录', count: dailyCounts.sleep },
    { key: 'meal', label: '饮食记录', count: dailyCounts.meal },
    { key: 'biochemical', label: '生化检查', count: dailyCounts.biochemical }
  ];

  return (
    <div style={{ padding: '24px' }}>
      {/* 统计卡片 */}
      <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
        <Col xs={12} sm={12} md={6}>
          <Card>
            <Statistic
              title="分析次数"
              value={statistics.totalAnalyses}
              prefix={<RobotOutlined />}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={6}>
          <Card>
            <Statistic
              title="健康评分"
              value={statistics.healthScore}
              suffix="分"
              prefix={<HeartOutlined />}
              valueStyle={{ color: getScoreColor(statistics.healthScore) }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={6}>
          <Card>
            <Statistic
              title="风险提示"
              value={statistics.riskCount}
              prefix={<WarningOutlined />}
              valueStyle={{ color: statistics.riskCount > 0 ? '#ff4d4f' : '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={6}>
          <Card>
            <Statistic
              title="改善建议"
              value={statistics.suggestionCount}
              prefix={<BulbOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* 主要内容卡片 */}
      <Card
        title={
          <Space>
            <RobotOutlined />
            <span>AI健康分析</span>
          </Space>
        }
        extra={
          <Space>
            <Button
              type="primary"
              icon={<LineChartOutlined />}
              onClick={generateAnalysis}
              loading={generating}
            >
              生成新分析
            </Button>
          </Space>
        }
      >
        {/* 筛选器 */}
        <Row gutter={[12, 12]} style={{ marginBottom: 12 }}>
          <Col xs={24} md={8}>
            <RangePicker
              value={dateRange}
              onChange={setDateRange}
              placeholder={['开始日期', '结束日期']}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={24} md={6}>
            <Select
              value={analysisType}
              onChange={setAnalysisType}
              style={{ width: '100%' }}
              placeholder="选择分析类型"
            >
              <Option value="all">全部类型</Option>
              <Option value="daily">每日分析</Option>
              <Option value="weekly">每周分析</Option>
              <Option value="monthly">每月分析</Option>
              <Option value="custom">自定义分析</Option>
            </Select>
          </Col>
        </Row>

        <Row gutter={[12, 12]}>
          <Col xs={24} lg={16}>
            <Spin spinning={loading}>
              {analyses.length === 0 ? (
                <Empty
                  description="暂无AI分析记录"
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                >
                  <Button type="primary" onClick={generateAnalysis} loading={generating}>
                    生成第一个分析
                  </Button>
                </Empty>
              ) : (
                <List
                  itemLayout="vertical"
                  dataSource={analyses}
                  renderItem={(item) => (
                    <List.Item
                      key={item.id}
                      actions={[
                        <Button
                          type="link"
                          onClick={() => showAnalysisDetail(item)}
                        >
                          查看详情
                        </Button>
                      ]}
                    >
                      <List.Item.Meta
                        avatar={<RobotOutlined style={{ fontSize: 24, color: '#1890ff' }} />}
                        title={
                          <Space>
                            <span>{item.title || '健康分析报告'}</span>
                            {getTypeTag(item.type)}
                            <Text type="secondary">
                              {dayjs(item.createdAt).format('YYYY-MM-DD HH:mm')}
                            </Text>
                          </Space>
                        }
                        description={
                          <Space direction="vertical" style={{ width: '100%' }}>
                        <Row gutter={[8, 8]}>
                          <Col xs={24} md={8}>
                                <Space>
                                  <Text strong>健康评分:</Text>
                                  <Progress
                                    type="circle"
                                    size={40}
                                    percent={item.healthScore}
                                    strokeColor={getScoreColor(item.healthScore)}
                                    format={(percent) => `${percent}`}
                                  />
                                </Space>
                              </Col>
                          <Col xs={24} md={8}>
                                <Space>
                                  <WarningOutlined style={{ color: '#faad14' }} />
                                  <Text>风险提示: {item.risks ? item.risks.length : 0} 项</Text>
                                </Space>
                              </Col>
                          <Col xs={24} md={8}>
                                <Space>
                                  <BulbOutlined style={{ color: '#52c41a' }} />
                                  <Text>改善建议: {item.suggestions ? item.suggestions.length : 0} 项</Text>
                                </Space>
                              </Col>
                            </Row>
                            <Paragraph ellipsis={{ rows: 2 }}>
                              {(item.summary || '基于您的健康数据，AI为您生成了个性化的健康分析报告...').split(/\n{2,}/)[0]}
                            </Paragraph>
                          </Space>
                        }
                      />
                    </List.Item>
                  )}
                />
              )}
            </Spin>
          </Col>
          <Col xs={24} lg={8}>
            <Card size="small" title="指定检查分析">
              <Space direction="vertical" style={{ width: '100%' }} size={12}>
                <DatePicker
                  value={testDate}
                  onChange={setTestDate}
                  style={{ width: '100%' }}
                  placeholder="选择检查日期"
                />
                <Text type="secondary">当日数据</Text>
                <List
                  size="small"
                  dataSource={sourceOptions}
                  renderItem={(item) => (
                    <List.Item>
                      <Checkbox
                        checked={selectedSources.includes(item.key)}
                        onChange={(e) => toggleSource(item.key, e.target.checked)}
                      >
                        <Space>
                          <Text>{item.label}</Text>
                          <Text type="secondary">{item.count} 条</Text>
                        </Space>
                      </Checkbox>
                    </List.Item>
                  )}
                />
                <Space style={{ width: '100%', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <Text type="secondary">当日检查类型</Text>
                  <Space>
                    <Button
                      size="small"
                      onClick={selectAllTests}
                      disabled={!selectedSources.includes('biochemical') || testTypes.length === 0}
                    >
                      全选
                    </Button>
                    <Button
                      size="small"
                      onClick={clearAllTests}
                      disabled={!selectedSources.includes('biochemical') || selectedTestTypes.length === 0}
                    >
                      清空
                    </Button>
                  </Space>
                </Space>
                <Spin spinning={testsLoading}>
                  {!selectedSources.includes('biochemical') ? (
                    <Empty description="未选择生化检查" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                  ) : testTypes.length === 0 ? (
                    <Empty description="当天暂无检查类型" image={Empty.PRESENTED_IMAGE_SIMPLE} />
                  ) : (
                    <List
                      size="small"
                      dataSource={testTypes}
                      renderItem={(item) => (
                        <List.Item>
                          <Checkbox
                            checked={selectedTestTypes.includes(item.type)}
                            onChange={(e) => toggleTestType(item.type, e.target.checked)}
                          >
                            <Space>
                              <Text>{item.type}</Text>
                              <Text type="secondary">
                                {item.count} 项
                              </Text>
                            </Space>
                          </Checkbox>
                        </List.Item>
                      )}
                    />
                  )}
                </Spin>
                <Button
                  type="primary"
                  block
                  onClick={generateSelectedAnalysis}
                  loading={generating}
                  disabled={
                    selectedSources.length === 0 ||
                    (selectedSources.includes('biochemical') && selectedTestTypes.length === 0)
                  }
                >
                  分析选中检查
                </Button>
              </Space>
            </Card>
          </Col>
        </Row>
      </Card>

      {/* 分析详情模态框 */}
      <Modal
        title={
          <Space>
            <RobotOutlined />
            <span>AI分析详情</span>
            {selectedAnalysis && getTypeTag(selectedAnalysis.type)}
          </Space>
        }
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setModalVisible(false)}>
            关闭
          </Button>
        ]}
        width="95%"
      >
        {selectedAnalysis && (
          <div>
            {/* 基本信息 */}
            <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
              <Col xs={24} md={8}>
                <Card size="small">
                  <Statistic
                    title="健康评分"
                    value={selectedAnalysis.healthScore}
                    suffix="分"
                    valueStyle={{ color: getScoreColor(selectedAnalysis.healthScore) }}
                  />
                </Card>
              </Col>
              <Col xs={24} md={8}>
                <Card size="small">
                  <Statistic
                    title="分析时间"
                    value={dayjs(selectedAnalysis.createdAt).format('MM-DD HH:mm')}
                    prefix={<HistoryOutlined />}
                  />
                </Card>
              </Col>
              <Col xs={24} md={8}>
                <Card size="small">
                  <Statistic
                    title="数据来源"
                    value={selectedAnalysis.dataSource || '综合数据'}
                    prefix={<CheckCircleOutlined />}
                  />
                </Card>
              </Col>
            </Row>

            {/* 数据概览 */}
            {selectedAnalysis.dataSummary && (
              <Card title="数据概览" size="small" style={{ marginBottom: 16 }}>
                <Space direction="vertical" style={{ width: '100%' }}>
                  {(() => {
                    const total = selectedAnalysis.dataSummary['总记录数'] || {};
                    const weight = selectedAnalysis.dataSummary['体重统计'] || {};
                    const bp = selectedAnalysis.dataSummary['血压统计'] || {};
                    const lines = [];
                    if (total) {
                      const h = total['健康记录'] ?? 0;
                      const s = total['睡眠记录'] ?? 0;
                      const m = total['饮食记录'] ?? 0;
                      const b = total['生化检查'] ?? 0;
                      lines.push(`总记录数：健康${h}、睡眠${s}、饮食${m}、生化${b}`);
                    }
                    if (Object.keys(weight).length) {
                      lines.push(`体重：平均${weight['平均值'] || '-'}，最高${weight['最高值'] || '-'}，最低${weight['最低值'] || '-'}`);
                    }
                    if (Object.keys(bp).length) {
                      lines.push(`血压：收缩压${bp['平均收缩压'] || '-'}，舒张压${bp['平均舒张压'] || '-'}`);
                    }
                    return lines.map((line, idx) => <Paragraph key={idx} style={{ marginBottom: 8 }}>{line}</Paragraph>);
                  })()}
                </Space>
              </Card>
            )}

            {/* 分析摘要 */}
            <Card title="分析摘要" size="small" style={{ marginBottom: 16 }}>
              <Space direction="vertical" style={{ width: '100%' }}>
                {(selectedAnalysis.summary || '基于您最近的健康数据，AI为您生成了个性化的分析报告。')
                  .split(/\n{2,}/)
                  .map((p, i) => (
                    <Paragraph key={i}>{p}</Paragraph>
                  ))}
              </Space>
            </Card>

            {/* 风险提示 */}
            <Card title="风险提示" size="small" style={{ marginBottom: 16 }}>
              {renderRisks(selectedAnalysis.risks)}
            </Card>

            {/* 改善建议 */}
            <Card title="改善建议" size="small">
              {renderSuggestions(selectedAnalysis.suggestions)}
            </Card>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AIAnalysis;
