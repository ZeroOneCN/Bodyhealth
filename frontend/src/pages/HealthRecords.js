import React, { useState, useEffect, useCallback } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  DatePicker,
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
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { healthAPI } from '../utils/api';

const { Title } = Typography;
const { RangePicker } = DatePicker;

const HealthRecords = () => {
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

      const response = await healthAPI.getList(params);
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
      const response = await healthAPI.getStats(30); // 最近30天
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
        recordDate: dayjs(record.recordDate),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        recordDate: dayjs(),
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
    const data = {
      ...values,
      recordDate: values.recordDate.format('YYYY-MM-DD'),
    };
    if (typeof data.notes === 'string') {
      const trimmed = data.notes.trim();
      data.notes = trimmed.length > 0 ? trimmed : null;
    }

    if (editingRecord) {
      await healthAPI.update(editingRecord.id, data);
      message.success('更新成功！');
    } else {
        await healthAPI.create(data);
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
      await healthAPI.delete(id);
      message.success('删除成功！');
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
    } catch (error) {
      console.error('Failed to delete record:', error);
    }
  };

  // 表格列定义
  const columns = [
    {
      title: '记录日期',
      dataIndex: 'recordDate',
      key: 'recordDate',
      render: (date) => dayjs(date).format('YYYY-MM-DD'),
      sorter: true,
    },
    {
      title: '体重 (kg)',
      dataIndex: 'weight',
      key: 'weight',
      render: (value) => value ? `${value} kg` : '-',
    },
    {
      title: '身高 (cm)',
      dataIndex: 'height',
      key: 'height',
      render: (value) => value ? `${value} cm` : '-',
    },
    {
      title: '腰围 (cm)',
      dataIndex: 'waistCircumference',
      key: 'waistCircumference',
      render: (value) => value ? `${value} cm` : '-',
    },
    {
      title: '臀围 (cm)',
      dataIndex: 'hipCircumference',
      key: 'hipCircumference',
      render: (value) => value ? `${value} cm` : '-',
    },
    {
      title: '体脂率 (%)',
      dataIndex: 'bodyFatPercentage',
      key: 'bodyFatPercentage',
      render: (value) => value ? `${value} %` : '-',
    },
    {
      title: '血压 (mmHg)',
      key: 'bloodPressure',
      render: (record) => {
        if (record.systolicBP && record.diastolicBP) {
          const systolic = parseInt(record.systolicBP);
          const diastolic = parseInt(record.diastolicBP);
          let color = 'green';
          if (systolic >= 140 || diastolic >= 90) color = 'red';
          else if (systolic >= 130 || diastolic >= 80) color = 'orange';
          
          return (
            <Tag color={color}>
              {record.systolicBP}/{record.diastolicBP}
            </Tag>
          );
        }
        return '-';
      },
    },
    {
      title: '心率 (bpm)',
      dataIndex: 'heartRate',
      key: 'heartRate',
      render: (value) => {
        if (!value) return '-';
        const rate = parseInt(value);
        let color = 'green';
        if (rate < 60 || rate > 100) color = 'orange';
        if (rate < 50 || rate > 120) color = 'red';
        
        return <Tag color={color}>{value} bpm</Tag>;
      },
    },
    {
      title: '体温 (°C)',
      dataIndex: 'bodyTemperature',
      key: 'bodyTemperature',
      render: (value) => {
        if (!value) return '-';
        const temp = parseFloat(value);
        let color = 'green';
        if (temp < 36.0 || temp > 37.5) color = 'orange';
        if (temp < 35.0 || temp > 38.0) color = 'red';
        
        return <Tag color={color}>{value} °C</Tag>;
      },
    },
    {
      title: '血糖 (mmol/L)',
      dataIndex: 'bloodSugar',
      key: 'bloodSugar',
      render: (value) => {
        if (!value) return '-';
        const sugar = parseFloat(value);
        let color = 'green';
        if (sugar < 3.9 || sugar > 6.1) color = 'orange';
        if (sugar < 3.0 || sugar > 7.8) color = 'red';
        
        return <Tag color={color}>{value} mmol/L</Tag>;
      },
    },
    {
      title: '备注',
      dataIndex: 'notes',
      key: 'notes',
      render: (value) => (typeof value === 'string' ? value : ''),
      ellipsis: true,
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
      <Title level={2} style={{ marginBottom: '24px' }}>
        健康记录
      </Title>

      {/* 统计卡片 */}
      {stats && (
        <Row gutter={[16, 16]} style={{ marginBottom: '24px' }}>
          <Col xs={12} sm={8} lg={4}>
            <Card size="small">
              <Statistic
                title="平均体重"
                value={stats.avgWeight ? parseFloat(stats.avgWeight).toFixed(1) : 0}
                suffix="kg"
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <Card size="small">
              <Statistic
                title="平均收缩压"
                value={stats.avgSystolicBP ? parseFloat(stats.avgSystolicBP).toFixed(0) : 0}
                suffix="mmHg"
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <Card size="small">
              <Statistic
                title="平均舒张压"
                value={stats.avgDiastolicBP ? parseFloat(stats.avgDiastolicBP).toFixed(0) : 0}
                suffix="mmHg"
                valueStyle={{ color: '#52c41a' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <Card size="small">
              <Statistic
                title="平均心率"
                value={stats.avgHeartRate ? parseFloat(stats.avgHeartRate).toFixed(0) : 0}
                suffix="bpm"
                valueStyle={{ color: '#ff4d4f' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <Card size="small">
              <Statistic
                title="平均体温"
                value={stats.avgBodyTemperature ? parseFloat(stats.avgBodyTemperature).toFixed(1) : 0}
                suffix="°C"
                valueStyle={{ color: '#faad14' }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={8} lg={4}>
            <Card size="small">
              <Statistic
                title="平均血糖"
                value={stats.avgBloodSugar ? parseFloat(stats.avgBloodSugar).toFixed(1) : 0}
                suffix="mmol/L"
                valueStyle={{ color: '#722ed1' }}
              />
            </Card>
          </Col>
        </Row>
      )}

      {/* 搜索和操作栏 */}
      <Card style={{ marginBottom: '16px' }}>
        <Row gutter={[16, 16]} align="middle">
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
          scroll={{ x: 1200 }}
        />
      </Card>

      {/* 新增/编辑模态框 */}
      <Modal
        title={editingRecord ? '编辑健康记录' : '添加健康记录'}
        open={modalVisible}
        onCancel={closeModal}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
        >
          <Form.Item
            name="recordDate"
            label="记录日期"
            rules={[{ required: true, message: '请选择记录日期！' }]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="weight"
                label="体重 (kg)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的体重！' },
                ]}
              >
                <Input placeholder="请输入体重" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="heartRate"
                label="心率 (bpm)"
                rules={[
                  { pattern: /^\d+$/, message: '请输入有效的心率！' },
                ]}
              >
                <Input placeholder="请输入心率" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="height"
                label="身高 (cm)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的身高！' },
                ]}
              >
                <Input placeholder="请输入身高" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="waistCircumference"
                label="腰围 (cm)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的腰围！' },
                ]}
              >
                <Input placeholder="请输入腰围" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="hipCircumference"
                label="臀围 (cm)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的臀围！' },
                ]}
              >
                <Input placeholder="请输入臀围" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="bodyFatPercentage"
                label="体脂率 (%)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的体脂率！' },
                ]}
              >
                <Input placeholder="请输入体脂率" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="systolicBP"
                label="收缩压 (mmHg)"
                rules={[
                  { pattern: /^\d+$/, message: '请输入有效的收缩压！' },
                ]}
              >
                <Input placeholder="请输入收缩压" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="diastolicBP"
                label="舒张压 (mmHg)"
                rules={[
                  { pattern: /^\d+$/, message: '请输入有效的舒张压！' },
                ]}
              >
                <Input placeholder="请输入舒张压" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="bodyTemperature"
                label="体温 (°C)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的体温！' },
                ]}
              >
                <Input placeholder="请输入体温" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="bloodSugar"
                label="血糖 (mmol/L)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的血糖值！' },
                ]}
              >
                <Input placeholder="请输入血糖值" />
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

export default HealthRecords;
