import React, { useState, useEffect, useCallback } from 'react';
import {
  Table,
  Button,
  Modal,
  Form,
  Input,
  DatePicker,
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
  CoffeeOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { mealAPI, aiAPI } from '../utils/api';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const MealRecords = () => {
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
    mealType: null,
  });
  const [stats, setStats] = useState(null);
  const [dailyMeals, setDailyMeals] = useState(null);

  // 用餐类型选项
  const mealTypeOptions = [
    { value: 'breakfast', label: '早餐', color: 'orange' },
    { value: 'lunch', label: '午餐', color: 'green' },
    { value: 'dinner', label: '晚餐', color: 'blue' },
    { value: 'snack', label: '零食', color: 'purple' },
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

      if (filters.mealType) {
        params.mealType = filters.mealType;
      }

      const response = await mealAPI.getList(params);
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
      const response = await mealAPI.getStats(30); // 最近30天
      setStats(response);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  }, []);

  // 加载今日用餐记录
  const loadDailyMeals = useCallback(async () => {
    try {
      const today = dayjs().format('YYYY-MM-DD');
      const response = await mealAPI.getDailyMeals(today);
      setDailyMeals(response);
    } catch (error) {
      console.error('Failed to load daily meals:', error);
    }
  }, []);

  useEffect(() => {
    loadRecords();
    loadStats();
    loadDailyMeals();
  }, [loadRecords, loadStats, loadDailyMeals]);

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
    setFilters({ dateRange: null, mealType: null });
  };

  // 打开新增/编辑模态框
  const openModal = (record = null) => {
    setEditingRecord(record);
    setModalVisible(true);
    if (record) {
      form.setFieldsValue({
        ...record,
        mealDate: dayjs(record.mealDate),
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        mealDate: dayjs(),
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
      mealDate: values.mealDate.format('YYYY-MM-DD'),
    };
    if (typeof data.notes === 'string') {
      const trimmed = data.notes.trim();
      data.notes = trimmed.length > 0 ? trimmed : null;
    }

    if (editingRecord) {
      await mealAPI.update(editingRecord.id, data);
      message.success('更新成功！');
    } else {
        await mealAPI.create(data);
        message.success('添加成功！');
      }

      closeModal();
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
      loadDailyMeals();
    } catch (error) {
      console.error('Failed to save record:', error);
    }
  };

  // 删除记录
  const handleDelete = async (id) => {
    try {
      await mealAPI.delete(id);
      message.success('删除成功！');
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
      loadDailyMeals();
    } catch (error) {
      console.error('Failed to delete record:', error);
    }
  };

  // 渲染用餐类型分布
  const renderMealTypeDistribution = () => {
    if (!stats?.mealTypeDistribution) return null;

    const typeColors = {
      breakfast: '#faad14',
      lunch: '#52c41a',
      dinner: '#1890ff',
      snack: '#722ed1',
    };

    const typeLabels = {
      breakfast: '早餐',
      lunch: '午餐',
      dinner: '晚餐',
      snack: '零食',
    };

    return (
      <Row gutter={[8, 4]}>
        {Object.entries(stats.mealTypeDistribution).map(([type, count]) => (
          <Col key={type} span={12}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <Tag color={typeColors[type]}>{typeLabels[type]}</Tag>
              <Text>{count}次</Text>
            </div>
          </Col>
        ))}
      </Row>
    );
  };

  // 渲染今日用餐
  const renderDailyMeals = () => {
    if (!dailyMeals?.meals) return null;

    return Object.entries(dailyMeals.meals).map(([type, meals]) => {
      const typeOption = mealTypeOptions.find(opt => opt.value === type);
      if (!meals || meals.length === 0) return null;

      return (
        <Col key={type} xs={24} sm={12}>
          <Tag color={typeOption?.color} style={{ marginBottom: '6px' }}>
            {typeOption?.label}
          </Tag>
          {meals.map((meal, index) => (
            <div key={index} style={{ marginLeft: '8px', marginBottom: '2px' }}>
              <Text>{meal.foodName}</Text>
              {meal.calories && <Text type="secondary"> - {meal.calories} kcal</Text>}
            </div>
          ))}
        </Col>
      );
    });
  };

  // 表格列定义
  const columns = [
    {
      title: '用餐日期',
      dataIndex: 'mealDate',
      key: 'mealDate',
      render: (date) => dayjs(date).format('YYYY-MM-DD'),
      sorter: true,
    },
    {
      title: '用餐类型',
      dataIndex: 'mealType',
      key: 'mealType',
      render: (type) => {
        const option = mealTypeOptions.find(opt => opt.value === type);
        return option ? <Tag color={option.color}>{option.label}</Tag> : '-';
      },
    },
    {
      title: '食物名称',
      dataIndex: 'foodName',
      key: 'foodName',
    },
    {
      title: '热量 (kcal)',
      dataIndex: 'calories',
      key: 'calories',
      render: (calories) => calories ? `${calories} kcal` : '-',
    },
    {
      title: '蛋白质 (g)',
      dataIndex: 'protein',
      key: 'protein',
      render: (protein) => protein ? `${protein} g` : '-',
    },
    {
      title: '碳水化合物 (g)',
      dataIndex: 'carbohydrates',
      key: 'carbohydrates',
      render: (carbs) => carbs ? `${carbs} g` : '-',
    },
    {
      title: '脂肪 (g)',
      dataIndex: 'fat',
      key: 'fat',
      render: (fat) => fat ? `${fat} g` : '-',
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
      <Title level={2} style={{ marginBottom: '16px' }}>
        <CoffeeOutlined style={{ marginRight: '8px' }} />
        用餐记录
      </Title>

      {/* 统计卡片 */}
      <Row gutter={[12, 12]} style={{ marginBottom: '16px' }}>
        <Col xs={24} sm={12} lg={6}>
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
        <Col xs={24} sm={12} lg={6}>
          <Card
            size="small"
            style={{ height: 120 }}
            bodyStyle={{ padding: '12px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
          >
            <Statistic
              title="日均摄入热量"
              value={stats?.avgCaloriesPerDay ? parseFloat(stats.avgCaloriesPerDay).toFixed(0) : 0}
              suffix="kcal"
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            size="small"
            style={{ height: 120 }}
            bodyStyle={{ padding: '12px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}
          >
            <Statistic
              title="总热量"
              value={stats?.totalCalories || 0}
              suffix="kcal"
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card
            size="small"
            style={{ height: 120 }}
            bodyStyle={{ padding: '12px', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
          >
            <Text strong>用餐类型分布</Text>
            {renderMealTypeDistribution()}
          </Card>
        </Col>
      </Row>

      {/* 今日用餐 */}
      {dailyMeals && (
        <Card title="今日用餐" style={{ marginBottom: '16px' }} bodyStyle={{ padding: '12px' }}>
          <Row gutter={[12, 12]} align="middle">
            <Col xs={24} lg={18}>
              <Row gutter={[12, 8]}>{renderDailyMeals()}</Row>
            </Col>
            <Col xs={24} lg={6}>
              <Statistic
                title="今日总热量"
                value={dailyMeals.totalCalories || 0}
                suffix="kcal"
                valueStyle={{ color: '#1890ff', fontSize: '20px' }}
              />
            </Col>
          </Row>
        </Card>
      )}

      {/* 搜索和操作栏 */}
      <Card style={{ marginBottom: '12px' }} bodyStyle={{ padding: '12px' }}>
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} sm={8} lg={7}>
            <RangePicker
              value={filters.dateRange}
              onChange={(dates) => setFilters({ ...filters, dateRange: dates })}
              placeholder={['开始日期', '结束日期']}
              style={{ width: '100%' }}
            />
          </Col>
          <Col xs={24} sm={8} lg={6}>
            <Select
              value={filters.mealType}
              onChange={(value) => setFilters({ ...filters, mealType: value })}
              placeholder="选择用餐类型"
              allowClear
              style={{ width: '100%' }}
            >
              {mealTypeOptions.map(option => (
                <Option key={option.value} value={option.value}>
                  {option.label}
                </Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={8} lg={5}>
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
          <Col xs={24} sm={24} lg={6} style={{ textAlign: 'right' }}>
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
          scroll={{ x: 1000 }}
        />
      </Card>

      {/* 新增/编辑模态框 */}
      <Modal
        title={editingRecord ? '编辑用餐记录' : '添加用餐记录'}
        open={modalVisible}
        onCancel={closeModal}
        footer={null}
        width={700}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSave}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="mealDate"
                label="用餐日期"
                rules={[{ required: true, message: '请选择用餐日期！' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="mealType"
                label="用餐类型"
                rules={[{ required: true, message: '请选择用餐类型！' }]}
              >
                <Select placeholder="请选择用餐类型">
                  {mealTypeOptions.map(option => (
                    <Option key={option.value} value={option.value}>
                      {option.label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="foodName"
            label="食物名称"
            rules={[{ required: true, message: '请输入食物名称！' }]}
          >
            <Input
              placeholder="请输入食物名称"
              addonAfter={(
                <Button
                  type="default"
                  onClick={async () => {
                    const name = form.getFieldValue('foodName');
                    if (!name || !String(name).trim()) {
                      message.warning('请先输入食物名称');
                      return;
                    }
                    try {
                      const res = await aiAPI.analyzeNutrition({ food_name: String(name).trim() });
                      const n = res?.nutrition || res;
                      const patch = {};
                      const toNum = (v) => {
                        if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
                        if (typeof v === 'string') {
                          const num = parseFloat(v.replace(/[^0-9.]/g, ''));
                          return Number.isFinite(num) ? num : undefined;
                        }
                        return undefined;
                      };
                      const cal = toNum(n?.calories); if (cal !== undefined) patch.calories = cal;
                      const pro = toNum(n?.protein); if (pro !== undefined) patch.protein = pro;
                      const carbs = toNum(n?.carbohydrates); if (carbs !== undefined) patch.carbohydrates = carbs;
                      const fat = toNum(n?.fat); if (fat !== undefined) patch.fat = fat;
                      if (Object.keys(patch).length > 0) {
                        form.setFieldsValue(patch);
                        message.success('AI已填充营养信息');
                      } else {
                        message.info('AI未返回可用营养数据');
                      }
                    } catch (err) {
                      console.error(err);
                      message.error('AI营养分析失败');
                    }
                  }}
                >
                  AI热量助手
                </Button>
              )}
            />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="calories"
                label="热量 (kcal)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的热量值！' },
                ]}
              >
                <Input placeholder="请输入热量" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="protein"
                label="蛋白质 (g)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的蛋白质含量！' },
                ]}
              >
                <Input placeholder="请输入蛋白质含量" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="carbohydrates"
                label="碳水化合物 (g)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的碳水化合物含量！' },
                ]}
              >
                <Input placeholder="请输入碳水化合物含量" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="fat"
                label="脂肪 (g)"
                rules={[
                  { pattern: /^\d+(\.\d{1,2})?$/, message: '请输入有效的脂肪含量！' },
                ]}
              >
                <Input placeholder="请输入脂肪含量" />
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

export default MealRecords;
