import React, { useState, useEffect, useCallback } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  DatePicker,
  TimePicker,
  Select,
  Space,
  Popconfirm,
  message,
  Card,
  Row,
  Col,
  Statistic,
  Typography,
  Tag,
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  MoonOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { sleepAPI } from '../utils/api';

const { Title } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const SleepRecords = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [filters, setFilters] = useState({
    dateRange: null,
  });
  const [stats, setStats] = useState(null);

  const computeDuration = (sleepDate, bedTime, wakeTime) => {
    if (!sleepDate || !bedTime || !wakeTime) return undefined;
    const baseDate = typeof sleepDate === 'string' ? dayjs(sleepDate) : sleepDate;
    const bed = dayjs(`${baseDate.format('YYYY-MM-DD')} ${bedTime}`, 'YYYY-MM-DD HH:mm');
    let wake = dayjs(`${baseDate.format('YYYY-MM-DD')} ${wakeTime}`, 'YYYY-MM-DD HH:mm');
    if (wake.isBefore(bed)) {
      wake = wake.add(1, 'day');
    }
    const minutes = wake.diff(bed, 'minute');
    if (minutes < 0) return undefined;
    return (minutes / 60).toFixed(1);
  };

  const formatSleepMinutes = (value) => {
    if (value === null || value === undefined || value === '') return '-';
    const parsed = typeof value === 'number' ? value : Number(String(value));
    if (!Number.isFinite(parsed)) return '-';
    const minutes = Math.round(parsed);
    if (minutes <= 0) return '-';
    const hours = Math.floor(minutes / 60);
    const remain = minutes % 60;
    if (hours > 0 && remain > 0) return `${hours}小时${remain}分钟`;
    if (hours > 0) return `${hours}小时`;
    return `${remain}分钟`;
  };

  // 睡眠质量选项
  const qualityOptions = [
    { value: 'excellent', label: '优秀', color: 'green' },
    { value: 'good', label: '良好', color: 'blue' },
    { value: 'fair', label: '一般', color: 'orange' },
    { value: 'poor', label: '较差', color: 'red' },
  ];

  // 加载记录列表
  const loadRecords = useCallback(async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const params = {
        page,
        limit: pageSize,
      };

      if (filters.dateRange) {
        params.startDate = filters.dateRange[0].format('YYYY-MM-DD');
        params.endDate = filters.dateRange[1].format('YYYY-MM-DD');
      }

      const response = await sleepAPI.getList(params);
      setRecords(response.records);
      setPagination({
        current: page,
        pageSize,
        total: response.total,
      });
    } catch (error) {
      console.error('Failed to load records:', error);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  // 加载统计数据
  const loadStats = useCallback(async () => {
    try {
      const response = await sleepAPI.getStats(30); // 最近30天
      setStats(response);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  }, []);

  useEffect(() => {
    loadRecords();
    loadStats();
  }, [loadRecords, loadStats]);

  // 处理表格分页变化
  const handleTableChange = (paginationInfo) => {
    loadRecords(paginationInfo.current, paginationInfo.pageSize);
  };

  // 处理搜索
  const handleSearch = () => {
    loadRecords(1, pagination.pageSize);
  };

  // 重置搜索
  const handleReset = () => {
    setFilters({ dateRange: null });
  };

  // 打开新增/编辑模态框
  const openModal = (record = null) => {
    setEditingRecord(record);
    setModalVisible(true);
    if (record) {
      form.setFieldsValue({
        ...record,
        sleepDate: dayjs(record.sleepDate),
        bedTime: record.bedTime ? dayjs(record.bedTime, 'HH:mm') : null,
        wakeTime: record.wakeTime ? dayjs(record.wakeTime, 'HH:mm') : null,
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        sleepDate: dayjs(),
      });
    }
  };

  // 关闭模态框
  const closeModal = () => {
    setModalVisible(false);
    setEditingRecord(null);
    form.resetFields();
  };

  // 保存记录
  const handleSave = async (values) => {
    try {
      const deepSleepValue = values.deepSleep !== undefined && values.deepSleep !== null && values.deepSleep !== ''
        ? Number(values.deepSleep)
        : undefined;
      const lightSleepValue = values.lightSleep !== undefined && values.lightSleep !== null && values.lightSleep !== ''
        ? Number(values.lightSleep)
        : undefined;
      const data = {
        sleepDate: values.sleepDate.format('YYYY-MM-DD'),
        bedTime: values.bedTime ? values.bedTime.format('HH:mm') : null,
        wakeTime: values.wakeTime ? values.wakeTime.format('HH:mm') : null,
        duration: values.duration,
        quality: values.quality,
        deepSleep: Number.isFinite(deepSleepValue) ? deepSleepValue : undefined,
        lightSleep: Number.isFinite(lightSleepValue) ? lightSleepValue : undefined,
      };

      if (typeof values.notes === 'string') {
        const trimmed = values.notes.trim();
        data.notes = trimmed.length > 0 ? trimmed : null;
      }

      // 若未填写时长但已填写时间，则自动计算
      if (!data.duration && data.bedTime && data.wakeTime) {
        const autoDuration = computeDuration(data.sleepDate, data.bedTime, data.wakeTime);
        if (autoDuration) data.duration = autoDuration;
      }

      if (editingRecord) {
        await sleepAPI.update(editingRecord.id, data);
        message.success('更新成功！');
      } else {
        await sleepAPI.create(data);
        message.success('添加成功！');
      }

      closeModal();
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
    } catch (error) {
      console.error('Failed to save record:', error);
    }
  };

  // 删除记录
  const handleDelete = async (id) => {
    try {
      await sleepAPI.delete(id);
      message.success('删除成功！');
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
    } catch (error) {
      console.error('Failed to delete record:', error);
    }
  };

  // 渲染睡眠质量分布
  const renderQualityDistribution = () => {
    if (!stats?.qualityDistribution) return null;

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

    const entries = Object.entries(stats.qualityDistribution);
    const columns = [];
    for (let i = 0; i < entries.length; i += 2) {
      columns.push(entries.slice(i, i + 2));
    }

    return (
      <Row gutter={[8, 4]}>
        {columns.map((group, index) => (
          <Col span={12} key={index}>
            {group.map(([quality, count]) => (
              <div key={quality} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 0', fontSize: '12px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: qualityColors[quality] }} />
                  <span>{qualityLabels[quality]}</span>
                </span>
                <span>{count}次</span>
              </div>
            ))}
          </Col>
        ))}
      </Row>
    );
  };

  // 表格列定义
  const columns = [
    {
      title: '睡眠日期',
      dataIndex: 'sleepDate',
      key: 'sleepDate',
      render: (date) => dayjs(date).format('YYYY-MM-DD'),
      sorter: true,
    },
    {
      title: '就寝时间',
      dataIndex: 'bedTime',
      key: 'bedTime',
      render: (time) => time || '-',
    },
    {
      title: '起床时间',
      dataIndex: 'wakeTime',
      key: 'wakeTime',
      render: (time) => time || '-',
    },
    {
      title: '睡眠时长',
      dataIndex: 'duration',
      key: 'duration',
      render: (duration) => duration ? `${duration} 小时` : '-',
    },
    {
      title: '睡眠质量',
      dataIndex: 'quality',
      key: 'quality',
      render: (quality) => {
        const option = qualityOptions.find(opt => opt.value === quality);
        return option ? <Tag color={option.color}>{option.label}</Tag> : '-';
      },
    },
    {
      title: '深度睡眠',
      dataIndex: 'deepSleep',
      key: 'deepSleep',
      render: (deepSleep) => formatSleepMinutes(deepSleep),
    },
    {
      title: '浅度睡眠',
      dataIndex: 'lightSleep',
      key: 'lightSleep',
      render: (lightSleep) => formatSleepMinutes(lightSleep),
    },
    {
      title: '备注',
      dataIndex: 'notes',
      key: 'notes',
      render: (notes) => (notes ? notes : '-'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => openModal(record)}
          />
          <Popconfirm
            title="确定要删除这条记录吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      {/* 页面标题 */}
      <Title level={2} style={{ marginBottom: '16px' }}>
        <MoonOutlined style={{ marginRight: '8px' }} />
        睡眠记录
      </Title>

      {/* 统计卡片 */}
      <Row gutter={[12, 12]} style={{ marginBottom: '16px' }}>
        <Col xs={24} sm={12} lg={8}>
          <Card
            size="small"
            style={{ height: 120 }}
            bodyStyle={{ padding: '12px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
          >
            <Statistic
              title="总记录数"
              value={stats?.totalRecords || 0}
              suffix="条"
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={8}>
          <Card
            size="small"
            style={{ height: 120 }}
            bodyStyle={{ padding: '12px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
          >
            <Statistic
              title="平均睡眠时长"
              value={stats?.avgSleepDuration ? parseFloat(stats.avgSleepDuration).toFixed(1) : 0}
              suffix="小时"
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={24} lg={8}>
          <Card
            size="small"
            style={{ height: 120 }}
            bodyStyle={{ padding: '12px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
          >
            <span style={{ fontWeight: 600 }}>睡眠质量分布</span>
            {renderQualityDistribution()}
          </Card>
        </Col>
      </Row>

      {/* 搜索和操作栏 */}
      <Card style={{ marginBottom: '12px' }} bodyStyle={{ padding: '12px' }}>
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={12} lg={8}>
            <RangePicker
              value={filters.dateRange}
              onChange={(dates) => setFilters({ ...filters, dateRange: dates })}
              placeholder={['开始日期', '结束日期']}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={24} sm={12} lg={8}>
            <Space>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={handleSearch}
              >
                搜索
              </Button>
              <Button onClick={handleReset}>重置</Button>
            </Space>
          </Col>
          <Col xs={24} sm={24} lg={8} style={{ textAlign: 'right' }}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => openModal()}
            >
              添加记录
            </Button>
          </Col>
        </Row>
      </Card>

      {/* 数据表格 */}
      <Card>
        <Table
          columns={columns}
          dataSource={records}
          rowKey="id"
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) =>
              `第 ${range[0]}-${range[1]} 条，共 ${total} 条`,
          }}
          onChange={handleTableChange}
          scroll={{ x: 800 }}
        />
      </Card>

      {/* 新增/编辑模态框 */}
      <Modal
        title={editingRecord ? '编辑睡眠记录' : '添加睡眠记录'}
        open={modalVisible}
        onCancel={closeModal}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
          onValuesChange={(changed, all) => {
            if (changed.bedTime || changed.wakeTime) {
              const sleepDate = all.sleepDate;
              const bedTime = all.bedTime ? all.bedTime.format('HH:mm') : null;
              const wakeTime = all.wakeTime ? all.wakeTime.format('HH:mm') : null;
              const duration = computeDuration(sleepDate, bedTime, wakeTime);
              if (duration) {
                form.setFieldsValue({ duration });
              }
            }
          }}
        >
          <Form.Item
            name="sleepDate"
            label="睡眠日期"
            rules={[{ required: true, message: '请选择睡眠日期！' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="bedTime"
                label="就寝时间"
              >
                <TimePicker
                  format="HH:mm"
                  placeholder="请选择就寝时间"
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="wakeTime"
                label="起床时间"
              >
                <TimePicker
                  format="HH:mm"
                  placeholder="请选择起床时间"
                  style={{ width: '100%' }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="duration"
                label="睡眠时长 (小时)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的睡眠时长！' },
                ]}
              >
                <Input placeholder="请输入睡眠时长" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="quality"
                label="睡眠质量"
                rules={[{ required: true, message: '请选择睡眠质量！' }]}
              >
                <Select placeholder="请选择睡眠质量">
                  {qualityOptions.map(option => (
                    <Option key={option.value} value={option.value}>
                      {option.label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="deepSleep"
                label="深度睡眠 (分钟)"
                rules={[
                  { pattern: /^\d+$/, message: '请输入有效的深度睡眠时长！' },
                ]}
              >
                <Input placeholder="请输入深度睡眠时长" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="lightSleep"
                label="浅度睡眠 (分钟)"
                rules={[
                  { pattern: /^\d+$/, message: '请输入有效的浅度睡眠时长！' },
                ]}
              >
                <Input placeholder="请输入浅度睡眠时长" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="notes" label="备注">
            <Input.TextArea rows={3} placeholder="请输入备注信息" />
          </Form.Item>

          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={closeModal}>取消</Button>
              <Button type="primary" htmlType="submit">
                {editingRecord ? '更新' : '添加'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default SleepRecords;
