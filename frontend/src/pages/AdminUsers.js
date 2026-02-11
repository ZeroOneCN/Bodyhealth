import React, { useEffect, useState } from 'react';
import { Button, Card, DatePicker, Input, Modal, Space, Table, Tabs, Tag, Typography, message } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { adminUserAPI } from '../utils/api';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;

const genderLabelMap = {
  male: '男',
  female: '女',
  other: '其他'
};

const mealTypeLabelMap = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐'
};

const analysisTypeLabelMap = {
  daily: '每日',
  weekly: '每周',
  monthly: '每月',
  custom: '自定义'
};

const AdminUsers = () => {
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [keyword, setKeyword] = useState('');
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [activeTab, setActiveTab] = useState('health');
  const [dateRange, setDateRange] = useState(null);

  const [healthLoading, setHealthLoading] = useState(false);
  const [sleepLoading, setSleepLoading] = useState(false);
  const [mealLoading, setMealLoading] = useState(false);
  const [biochemicalLoading, setBiochemicalLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [banModalOpen, setBanModalOpen] = useState(false);
  const [banReason, setBanReason] = useState('');
  const [banTarget, setBanTarget] = useState(null);
  const [banSubmitting, setBanSubmitting] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiModalRecord, setAiModalRecord] = useState(null);

  const [healthData, setHealthData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [sleepData, setSleepData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [mealData, setMealData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [biochemicalData, setBiochemicalData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [aiData, setAiData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });

  const formatDate = (value) => {
    if (!value) return '-';
    return dayjs(value).format('YYYY-MM-DD');
  };

  const formatDateTime = (value) => {
    if (!value) return '-';
    return dayjs(value).format('YYYY-MM-DD HH:mm');
  };

  const buildRangeParams = (range) => {
    if (!Array.isArray(range) || range.length !== 2 || !range[0] || !range[1]) return {};
    return {
      start_date: range[0].format('YYYY-MM-DD'),
      end_date: range[1].format('YYYY-MM-DD')
    };
  };

  const formatSummaryFromJson = (jsonStr) => {
    if (!jsonStr || typeof jsonStr !== 'string') return '-';
    try {
      const obj = JSON.parse(jsonStr);
      const total = obj['总记录数'] || {};
      const parts = [];
      if (total) {
        const h = total['健康记录'] ?? 0;
        const s = total['睡眠记录'] ?? 0;
        const m = total['饮食记录'] ?? 0;
        const b = total['生化检查'] ?? 0;
        parts.push(`总记录数：健康${h}、睡眠${s}、饮食${m}、生化${b}`);
      }
      const weight = obj['体重统计'];
      if (weight) {
        parts.push(`体重：平均${weight['平均值'] || '-'}，最高${weight['最高值'] || '-'}，最低${weight['最低值'] || '-'}`);
      }
      const bp = obj['血压统计'];
      if (bp) {
        parts.push(`血压：收缩压${bp['平均收缩压'] || '-'}，舒张压${bp['平均舒张压'] || '-'}`);
      }
      return parts.length ? parts.join('。') + '。' : '-';
    } catch (_) {
      return '-';
    }
  };
  const formatSuggestionsShort = (text) => {
    if (!text) return '-';
    const cleaned = String(text)
      .split('\n')
      .map(line => line.replace(/^\s*[-*•]\s+/, '').replace(/^\s*\d+[.)]\s+/, ''))
      .join('\n');
    const items = cleaned
      .split(/(?<=[。！？])\s+/)
      .map(s => s.trim())
      .filter(s => s.length >= 6)
      .slice(0, 2);
    return items.length ? items.join('；') : cleaned.slice(0, 60);
  };
  const stripCodeFences = (text = '') => {
    return String(text)
      .replace(/```json[\s\S]*?```/g, (m) => m.replace(/```json|```/g, ''))
      .replace(/```[\s\S]*?```/g, (m) => m.replace(/```/g, ''));
  };
  const tryParseJSON = (text) => {
    const strip = stripCodeFences(text);
    try { return JSON.parse(strip); } catch(_) {}
    const first = strip.indexOf('{');
    const last = strip.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try { return JSON.parse(strip.slice(first, last + 1)); } catch(_) {}
    }
    return null;
  };
  const buildAiDetail = (record = {}) => {
    const parsed = tryParseJSON(record.ai_suggestions || '');
    const detail = {
      summary: formatSummaryFromJson(record.data_summary),
      suggestions: [],
      risks: [],
      preventiveMeasures: []
    };
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.summary === 'string') detail.summary = parsed.summary;
      if (Array.isArray(parsed.suggestions)) detail.suggestions = parsed.suggestions.filter(Boolean);
      if (Array.isArray(parsed.risks)) detail.risks = parsed.risks.filter(Boolean);
      const pm = parsed.preventiveMeasures || parsed.preventive_measures;
      if (Array.isArray(pm)) detail.preventiveMeasures = pm.filter(Boolean);
    }
    if (detail.suggestions.length === 0 && record.ai_suggestions) {
      const cleaned = stripCodeFences(record.ai_suggestions)
        .split('\n')
        .map(line => line.replace(/^\s*[-*•]\s+/, '').replace(/^\s*\d+[.)]\s+/, ''))
        .join('\n');
      detail.suggestions = cleaned
        .split(/(?<=[。！？])\s+/)
        .map(s => s.trim())
        .filter(s => s.length >= 8)
        .slice(0, 8);
    }
    return detail;
  };
  const openAiModal = (record) => {
    setAiModalRecord(record);
    setAiModalOpen(true);
  };

  const loadUsers = async (page = 1, pageSize = pagination.pageSize, kw = keyword) => {
    setLoading(true);
    try {
      const res = await adminUserAPI.getUsers({
        page,
        limit: pageSize,
        keyword: kw || undefined
      });
      setUsers(Array.isArray(res?.users) ? res.users : []);
      setPagination({
        current: res?.pagination?.page || page,
        pageSize: res?.pagination?.limit || pageSize,
        total: res?.pagination?.total || 0
      });
    } catch (e) {
      message.error('加载用户失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers(1, pagination.pageSize);
  }, []);

  const openDataModal = (user) => {
    setSelectedUser(user);
    setActiveTab('health');
    setDateRange(null);
    setDataModalOpen(true);
  };

  const openBanModal = (user) => {
    setBanTarget(user);
    setBanReason('');
    setBanModalOpen(true);
  };

  const submitBan = async () => {
    if (!banTarget?.id) return;
    if (!banReason.trim()) {
      message.error('请输入封禁理由');
      return;
    }
    setBanSubmitting(true);
    try {
      await adminUserAPI.banUser(banTarget.id, { reason: banReason.trim() });
      message.success('已封禁');
      setBanModalOpen(false);
      setBanTarget(null);
      setBanReason('');
      loadUsers(pagination.current, pagination.pageSize, keyword);
    } catch (e) {
      message.error('封禁失败');
    } finally {
      setBanSubmitting(false);
    }
  };

  const submitUnban = (user) => {
    Modal.confirm({
      title: '确认解封',
      content: `确认解封 ${user?.name || user?.username || '该用户'} 吗？`,
      okText: '解封',
      cancelText: '取消',
      onOk: async () => {
        try {
          await adminUserAPI.unbanUser(user.id);
          message.success('已解封');
          loadUsers(pagination.current, pagination.pageSize, keyword);
        } catch (e) {
          message.error('解封失败');
        }
      }
    });
  };

  const loadHealthRecords = async (page = 1, limit = healthData.pagination.limit, range = dateRange) => {
    if (!selectedUser?.id) return;
    setHealthLoading(true);
    try {
      const res = await adminUserAPI.getUserHealthRecords(selectedUser.id, {
        page,
        limit,
        ...buildRangeParams(range)
      });
      setHealthData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      message.error('获取健康记录失败');
    } finally {
      setHealthLoading(false);
    }
  };

  const loadSleepRecords = async (page = 1, limit = sleepData.pagination.limit, range = dateRange) => {
    if (!selectedUser?.id) return;
    setSleepLoading(true);
    try {
      const res = await adminUserAPI.getUserSleepRecords(selectedUser.id, {
        page,
        limit,
        ...buildRangeParams(range)
      });
      setSleepData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      message.error('获取睡眠记录失败');
    } finally {
      setSleepLoading(false);
    }
  };

  const loadMealRecords = async (page = 1, limit = mealData.pagination.limit, range = dateRange) => {
    if (!selectedUser?.id) return;
    setMealLoading(true);
    try {
      const res = await adminUserAPI.getUserMealRecords(selectedUser.id, {
        page,
        limit,
        ...buildRangeParams(range)
      });
      setMealData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      message.error('获取饮食记录失败');
    } finally {
      setMealLoading(false);
    }
  };

  const loadBiochemicalTests = async (page = 1, limit = biochemicalData.pagination.limit, range = dateRange) => {
    if (!selectedUser?.id) return;
    setBiochemicalLoading(true);
    try {
      const res = await adminUserAPI.getUserBiochemicalTests(selectedUser.id, {
        page,
        limit,
        ...buildRangeParams(range)
      });
      setBiochemicalData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      message.error('获取生化检查失败');
    } finally {
      setBiochemicalLoading(false);
    }
  };

  const loadAiAnalyses = async (page = 1, limit = aiData.pagination.limit, range = dateRange) => {
    if (!selectedUser?.id) return;
    setAiLoading(true);
    try {
      const res = await adminUserAPI.getUserAiAnalyses(selectedUser.id, {
        page,
        limit,
        ...buildRangeParams(range)
      });
      setAiData({
        records: Array.isArray(res?.analyses) ? res.analyses : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      message.error('获取AI分析失败');
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (!dataModalOpen || !selectedUser?.id) return;
    if (activeTab === 'health') loadHealthRecords(1, healthData.pagination.limit, dateRange);
    if (activeTab === 'sleep') loadSleepRecords(1, sleepData.pagination.limit, dateRange);
    if (activeTab === 'meal') loadMealRecords(1, mealData.pagination.limit, dateRange);
    if (activeTab === 'biochemical') loadBiochemicalTests(1, biochemicalData.pagination.limit, dateRange);
    if (activeTab === 'ai') loadAiAnalyses(1, aiData.pagination.limit, dateRange);
  }, [dataModalOpen, selectedUser, activeTab, dateRange]);

  const userColumns = [
    { title: 'ID', dataIndex: 'id', width: 80 },
    { title: '用户名', dataIndex: 'username', width: 120, ellipsis: true },
    { title: '姓名', dataIndex: 'name', width: 120, ellipsis: true },
    { title: '邮箱', dataIndex: 'email', width: 180, ellipsis: true },
    { title: '手机号', dataIndex: 'phone', width: 140 },
    { title: '性别', dataIndex: 'gender', width: 80, render: (value) => genderLabelMap[value] || value || '-' },
    {
      title: '角色',
      dataIndex: 'is_admin',
      width: 120,
      render: (value) => (value ? <Tag color="red">管理员</Tag> : <Tag>普通用户</Tag>)
    },
    {
      title: '状态',
      dataIndex: 'is_banned',
      width: 120,
      render: (value) => (value ? <Tag color="red">已封禁</Tag> : <Tag color="green">正常</Tag>)
    },
    { title: '封禁原因', dataIndex: 'banned_reason', width: 200, ellipsis: true, render: (value) => value || '-' },
    { title: '注册时间', dataIndex: 'created_at', width: 160, render: formatDateTime },
    {
      title: '操作',
      dataIndex: 'action',
      width: 200,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" onClick={() => openDataModal(record)}>
            查看数据
          </Button>
          {record.is_banned ? (
            <Button type="link" size="small" onClick={() => submitUnban(record)}>
              解封
            </Button>
          ) : (
            <Button type="link" size="small" danger onClick={() => openBanModal(record)}>
              封禁
            </Button>
          )}
        </Space>
      )
    }
  ];

  const tabs = [
    {
      key: 'health',
      label: '健康记录',
      children: (
        <Table
          rowKey="id"
          loading={healthLoading}
          dataSource={healthData.records}
          pagination={{
            current: healthData.pagination.page,
            pageSize: healthData.pagination.limit,
            total: healthData.pagination.total,
            onChange: (page, pageSize) => loadHealthRecords(page, pageSize, dateRange)
          }}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '日期', dataIndex: 'record_date', render: formatDate },
            { title: '体重', dataIndex: 'weight' },
            { title: '身高', dataIndex: 'height' },
            { title: '腰围', dataIndex: 'waist_circumference' },
            { title: '臀围', dataIndex: 'hip_circumference' },
            { title: '体脂率', dataIndex: 'body_fat_percentage' },
            { title: '收缩压', dataIndex: 'blood_pressure_systolic' },
            { title: '舒张压', dataIndex: 'blood_pressure_diastolic' },
            { title: '心率', dataIndex: 'heart_rate' },
            { title: '体温', dataIndex: 'body_temperature' },
            { title: '血糖', dataIndex: 'blood_sugar' },
            { title: '备注', dataIndex: 'notes' }
          ]}
        />
      )
    },
    {
      key: 'sleep',
      label: '睡眠记录',
      children: (
        <Table
          rowKey="id"
          loading={sleepLoading}
          dataSource={sleepData.records}
          pagination={{
            current: sleepData.pagination.page,
            pageSize: sleepData.pagination.limit,
            total: sleepData.pagination.total,
            onChange: (page, pageSize) => loadSleepRecords(page, pageSize, dateRange)
          }}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '日期', dataIndex: 'sleep_date', render: formatDate },
            { title: '就寝', dataIndex: 'bedtime' },
            { title: '起床', dataIndex: 'wake_time' },
            { title: '时长', dataIndex: 'sleep_duration' },
            { title: '质量', dataIndex: 'sleep_quality' },
            { title: '深度睡眠', dataIndex: 'deep_sleep' },
            { title: '浅睡眠', dataIndex: 'light_sleep' },
            { title: '备注', dataIndex: 'notes' }
          ]}
        />
      )
    },
    {
      key: 'meal',
      label: '饮食记录',
      children: (
        <Table
          rowKey="id"
          loading={mealLoading}
          dataSource={mealData.records}
          pagination={{
            current: mealData.pagination.page,
            pageSize: mealData.pagination.limit,
            total: mealData.pagination.total,
            onChange: (page, pageSize) => loadMealRecords(page, pageSize, dateRange)
          }}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '日期', dataIndex: 'meal_date', render: formatDate },
            { title: '类型', dataIndex: 'meal_type', render: (value) => mealTypeLabelMap[value] || value || '-' },
            { title: '食物描述', dataIndex: 'food_description' },
            { title: '卡路里', dataIndex: 'calories' },
            { title: '蛋白质', dataIndex: 'protein' },
            { title: '碳水', dataIndex: 'carbohydrates' },
            { title: '脂肪', dataIndex: 'fat' },
            { title: '备注', dataIndex: 'notes' }
          ]}
        />
      )
    },
    {
      key: 'biochemical',
      label: '生化检查',
      children: (
        <Table
          rowKey="id"
          loading={biochemicalLoading}
          dataSource={biochemicalData.records}
          pagination={{
            current: biochemicalData.pagination.page,
            pageSize: biochemicalData.pagination.limit,
            total: biochemicalData.pagination.total,
            onChange: (page, pageSize) => loadBiochemicalTests(page, pageSize, dateRange)
          }}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '日期', dataIndex: 'test_date', render: formatDate },
            { title: '检查类型', dataIndex: 'test_type' },
            { title: '项目', dataIndex: 'test_name' },
            { title: '结果', dataIndex: 'test_value' },
            { title: '单位', dataIndex: 'test_unit' },
            { title: '参考范围', dataIndex: 'reference_range' },
            { title: '备注', dataIndex: 'notes' }
          ]}
        />
      )
    },
    {
      key: 'ai',
      label: 'AI分析',
      children: (
        <Table
          rowKey="id"
          loading={aiLoading}
          dataSource={aiData.records}
          pagination={{
            current: aiData.pagination.page,
            pageSize: aiData.pagination.limit,
            total: aiData.pagination.total,
            onChange: (page, pageSize) => loadAiAnalyses(page, pageSize, dateRange)
          }}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '日期', dataIndex: 'analysis_date', render: formatDate },
            { title: '类型', dataIndex: 'analysis_type', render: (value) => analysisTypeLabelMap[value] || value || '-' },
            { title: '摘要', dataIndex: 'data_summary', render: (v) => (
              <Typography.Paragraph style={{ margin: 0 }} ellipsis={{ rows: 2 }}>
                {formatSummaryFromJson(v)}
              </Typography.Paragraph>
            ) },
            { title: '建议', dataIndex: 'ai_suggestions', render: (_, record) => (
              <Button type="link" onClick={() => openAiModal(record)}>查看详情</Button>
            ) }
          ]}
        />
      )
    }
  ];

  return (
    <>
    <Card>
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <div>
          <Title level={4} style={{ margin: 0 }}>用户管理</Title>
          <Text type="secondary">查看注册用户信息与数据记录</Text>
        </div>

        <Space>
          <Input
            placeholder="搜索用户名/姓名/邮箱/手机号"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            onPressEnter={() => loadUsers(1, pagination.pageSize, keyword)}
            style={{ width: 300 }}
          />
          <Button icon={<SearchOutlined />} onClick={() => loadUsers(1, pagination.pageSize, keyword)}>
            搜索
          </Button>
        </Space>

        <Table
          rowKey="id"
          loading={loading}
          dataSource={users}
          columns={userColumns}
          pagination={{
            current: pagination.current,
            pageSize: pagination.pageSize,
            total: pagination.total,
            onChange: (page, pageSize) => loadUsers(page, pageSize, keyword)
          }}
          scroll={{ x: 'max-content' }}
        />
      </Space>

      <Modal
        title={`${selectedUser?.name || selectedUser?.username || '用户'}的数据`}
        open={dataModalOpen}
        onCancel={() => {
          setDataModalOpen(false);
          setSelectedUser(null);
        }}
        footer={null}
        width="95%"
        destroyOnClose
      >
        <Space style={{ marginBottom: 16 }}>
          <span>筛选日期</span>
          <RangePicker value={dateRange} onChange={(value) => setDateRange(value || null)} allowClear />
          <Button onClick={() => setDateRange(null)}>清空</Button>
        </Space>
        <Tabs activeKey={activeTab} items={tabs} onChange={(key) => setActiveTab(key)} />
      </Modal>

      <Modal
        title={`封禁 ${banTarget?.name || banTarget?.username || '用户'}`}
        open={banModalOpen}
        onCancel={() => {
          setBanModalOpen(false);
          setBanReason('');
          setBanTarget(null);
        }}
        onOk={submitBan}
        okText="确认封禁"
        cancelText="取消"
        confirmLoading={banSubmitting}
        destroyOnClose
      >
        <Input.TextArea
          value={banReason}
          onChange={(e) => setBanReason(e.target.value)}
          placeholder="请输入封禁理由"
          rows={4}
        />
      </Modal>
    </Card>
      <Modal
        title="AI建议详情"
        open={aiModalOpen}
        onCancel={() => {
          setAiModalOpen(false);
          setAiModalRecord(null);
        }}
        footer={null}
        width="90%"
        destroyOnClose
      >
        {aiModalRecord ? (() => {
          const d = buildAiDetail(aiModalRecord);
          return (
            <Space direction="vertical" style={{ width: '100%' }}>
              <Card size="small" title="摘要">
                <Typography.Paragraph style={{ marginBottom: 0 }}>
                  {d.summary || '暂无摘要'}
                </Typography.Paragraph>
              </Card>
              <Card size="small" title="建议">
                {d.suggestions.length ? (
                  <Space direction="vertical" style={{ width: '100%' }}>
                    {d.suggestions.map((s, i) => (
                      <Typography.Paragraph key={i} style={{ marginBottom: 8 }}>{s}</Typography.Paragraph>
                    ))}
                  </Space>
                ) : (
                  <Typography.Text type="secondary">暂无建议</Typography.Text>
                )}
              </Card>
              <Card size="small" title="风险提示">
                {d.risks.length ? (
                  <Space direction="vertical" style={{ width: '100%' }}>
                    {d.risks.map((s, i) => (
                      <Typography.Paragraph key={i} style={{ marginBottom: 8 }}>{s}</Typography.Paragraph>
                    ))}
                  </Space>
                ) : (
                  <Typography.Text type="secondary">暂无风险提示</Typography.Text>
                )}
              </Card>
              {d.preventiveMeasures.length > 0 && (
                <Card size="small" title="预防措施">
                  <Space direction="vertical" style={{ width: '100%' }}>
                    {d.preventiveMeasures.map((s, i) => (
                      <Typography.Paragraph key={i} style={{ marginBottom: 8 }}>{s}</Typography.Paragraph>
                    ))}
                  </Space>
                </Card>
              )}
            </Space>
          );
        })() : null}
      </Modal>
    </>
  );
};


export default AdminUsers;
