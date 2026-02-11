import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Table,
  Button,
  Modal,
  Form,
  Input,
  DatePicker,
  InputNumber,
  Space,
  message,
  Popconfirm,
  Row,
  Col,
  Statistic,
  Tag,
  Select,
  Upload,
  Divider,
  Typography,
  List
} from 'antd';
import {
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  SearchOutlined,
  FileTextOutlined,
  ExperimentOutlined,
  AlertOutlined,
  UploadOutlined,
  MinusCircleOutlined,
  SaveOutlined
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { biochemicalAPI } from '../utils/api';

const { RangePicker } = DatePicker;
const { Option } = Select;
const { Text } = Typography;
const DEFAULT_UNITS = ['μmol/L', 'mmol/L', 'g/L', 'U/L', 'mL/(min*1.73m²)'].map((u) => ({
  unit_code: u,
  unit_label: u
}));

const BiochemicalTests = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [form] = Form.useForm();
  const [submitMode, setSubmitMode] = useState('close');
  const [units, setUnits] = useState(DEFAULT_UNITS);
  const [unitsLoading, setUnitsLoading] = useState(false);

  const [batchModalVisible, setBatchModalVisible] = useState(false);
  const [batchForm] = Form.useForm();
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [templateNameModalVisible, setTemplateNameModalVisible] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);

  const [importModalVisible, setImportModalVisible] = useState(false);
  const [importForm] = Form.useForm();
  const [importing, setImporting] = useState(false);
  const [importRows, setImportRows] = useState([]);
  const [importErrors, setImportErrors] = useState([]);
  const [searchText, setSearchText] = useState('');
  const [dateRange, setDateRange] = useState([]);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [statistics, setStatistics] = useState({
    totalRecords: 0,
    abnormalCount: 0,
    recentTestDate: null
  });

  const loadTemplates = useCallback(async () => {
    try {
      const res = await biochemicalAPI.getTemplates();
      const list = Array.isArray(res?.templates) ? res.templates : [];
      setTemplates(list);
    } catch (_) {
      setTemplates([]);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const applyTemplateToBatchForm = (templateId) => {
    const tmpl = templates.find((t) => String(t.id) === String(templateId));
    if (!tmpl) return;

    const defaultUnit = units?.[0]?.unit_label || DEFAULT_UNITS[0].unit_label;
    const mappedTests = (tmpl.items || [])
      .map((it) => ({
        testName: String(it?.test_name ?? '').trim(),
        testValue: undefined,
        testUnit: String(it?.test_unit ?? '').trim() || defaultUnit,
        referenceRange: String(it?.reference_range ?? '').trim()
      }))
      .filter((it) => it.testName);

    batchForm.setFieldsValue({
      templateId: tmpl.id,
      testType: tmpl.test_type || batchForm.getFieldValue('testType'),
      tests:
        mappedTests.length > 0
          ? mappedTests
          : [{ testName: '', testValue: undefined, testUnit: defaultUnit, referenceRange: '' }]
    });
  };

  const openSaveTemplateModal = async () => {
    try {
      const values = await batchForm.validateFields(['testType']);
      const testType = String(values?.testType || '').trim();
      const suggested = testType || '模板';
      setTemplateName(suggested);
      setTemplateNameModalVisible(true);
    } catch (_) {
      return;
    }
  };

  const saveCurrentBatchAsTemplate = async () => {
    const name = String(templateName || '').trim();
    if (!name) {
      message.error('请输入模板名称');
      return;
    }

    const values = batchForm.getFieldsValue(['testType', 'tests']);
    const testType = String(values?.testType || '').trim();
    const items = (values?.tests || [])
      .map((t) => ({
        testName: String(t?.testName ?? '').trim(),
        testUnit: String(t?.testUnit ?? '').trim(),
        referenceRange: String(t?.referenceRange ?? '').trim()
      }))
      .filter((it) => it.testName);

    if (!testType) {
      message.error('请先填写检查类型');
      return;
    }
    if (items.length === 0) {
      message.error('请先填写至少一个项目');
      return;
    }
    if (items.some((it) => !it.testUnit)) {
      message.error('请为模板中的项目选择单位');
      return;
    }

    try {
      const payload = {
        name,
        test_type: testType,
        items: items.map((it) => ({
          test_name: it.testName,
          test_unit: it.testUnit,
          reference_range: it.referenceRange || undefined
        }))
      };
      const res = await biochemicalAPI.createTemplate(payload);
      const created = res?.template;
      setTemplateNameModalVisible(false);
      setTemplateName('');
      await loadTemplates();
      if (created?.id !== undefined && created?.id !== null) {
        setSelectedTemplateId(created.id);
        batchForm.setFieldsValue({ templateId: created.id });
      }
      message.success('模板已保存');
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      message.error(backendMsg || '保存模板失败');
    }
  };

  const deleteTemplate = (templateId) => {
    const id = Number.parseInt(String(templateId), 10);
    if (!Number.isInteger(id)) return;
    biochemicalAPI.deleteTemplate(id)
      .then(async () => {
        if (String(selectedTemplateId) === String(id)) {
          setSelectedTemplateId(null);
          batchForm.setFieldsValue({ templateId: undefined });
        }
        await loadTemplates();
        message.success('模板已删除');
      })
      .catch((error) => {
        const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
        message.error(backendMsg || '删除模板失败');
      });
  };

  const loadUnits = async () => {
    setUnitsLoading(true);
    try {
      const res = await biochemicalAPI.getUnits();
      const list = Array.isArray(res?.units) ? res.units : [];
      if (list.length > 0) {
        setUnits(list);
        return;
      }
      setUnits(DEFAULT_UNITS);
    } catch (_) {
      setUnits(DEFAULT_UNITS);
    } finally {
      setUnitsLoading(false);
    }
  };

  // 获取记录列表
  const fetchRecords = useCallback(async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const startDate = dateRange[0] ? dateRange[0].format('YYYY-MM-DD') : undefined;
      const endDate = dateRange[1] ? dateRange[1].format('YYYY-MM-DD') : undefined;
      const params = {
        page,
        limit: pageSize,
        search: searchText,
        startDate,
        endDate
      };
      
      const [response, statsRes] = await Promise.all([
        biochemicalAPI.getRecords(params),
        biochemicalAPI.getTestsStats({ startDate, endDate })
      ]);
      setRecords(response.data.records);
      setPagination({
        current: page,
        pageSize,
        total: response.data.total
      });
      
      // 更新统计信息
      const stats = statsRes?.stats || {};
      setStatistics({
        totalRecords: stats.totalChecks ?? 0,
        abnormalCount: stats.abnormalIndicators ?? 0,
        recentTestDate: stats.recentTestDate || null
      });
    } catch (error) {
      message.error('获取生化检查记录失败');
    } finally {
      setLoading(false);
    }
  }, [searchText, dateRange]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  useEffect(() => {
    loadUnits();
  }, []);

  // 处理表格分页
  const handleTableChange = (pagination) => {
    fetchRecords(pagination.current, pagination.pageSize);
  };

  // 显示添加/编辑模态框
  const showModal = (record = null) => {
    setEditingRecord(record);
    setModalVisible(true);
    setSubmitMode('close');
    if (record) {
      const numericValue =
        record.value !== null &&
        record.value !== undefined &&
        record.value !== '' &&
        !Number.isNaN(Number(record.value))
          ? Number(record.value)
          : record.value;
      form.setFieldsValue({
        ...record,
        testDate: dayjs(record.testDate),
        value: numericValue
      });
    } else {
      form.resetFields();
    }
  };

  // 处理表单提交
  const handleSubmit = async (values) => {
    try {
      const data = {
        ...values,
        testDate: values.testDate.format('YYYY-MM-DD')
      };

      if (editingRecord) {
        await biochemicalAPI.updateRecord(editingRecord.id, data);
        message.success('更新生化检查记录成功');
      } else {
        await biochemicalAPI.createRecord(data);
        message.success('添加生化检查记录成功');
      }

      fetchRecords(pagination.current, pagination.pageSize);
      if (editingRecord || submitMode !== 'continue') {
        setModalVisible(false);
        return;
      }

      form.resetFields();
      form.setFieldsValue({
        testDate: values.testDate,
        testType: values.testType,
        unit: values.unit,
      });
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      if (typeof backendMsg === 'string' && backendMsg.includes('test_unit') && backendMsg.includes('empty')) {
        message.error('单位不能为空，请选择单位');
        return;
      }
      message.error(backendMsg || (editingRecord ? '更新记录失败' : '添加记录失败'));
    }
  };

  // 删除记录
  const handleDelete = async (id) => {
    try {
      await biochemicalAPI.deleteRecord(id);
      message.success('删除记录成功');
      fetchRecords(pagination.current, pagination.pageSize);
    } catch (error) {
      message.error('删除记录失败');
    }
  };

  const showBatchModal = () => {
    loadTemplates();
    setBatchModalVisible(true);
    setSelectedTemplateId(null);
    batchForm.resetFields();
    const defaultUnit = units?.[0]?.unit_label || DEFAULT_UNITS[0].unit_label;
    batchForm.setFieldsValue({
      testDate: dayjs(),
      testType: '生化检查',
      templateId: undefined,
      tests: [{ testName: '', testValue: undefined, testUnit: defaultUnit, referenceRange: '' }]
    });
  };

  const handleBatchSubmit = async (values) => {
    setBatchSubmitting(true);
    try {
      const payload = {
        test_date: values.testDate.format('YYYY-MM-DD'),
        test_type: values.testType,
        tests: (values.tests || []).map((t) => ({
          test_name: t.testName,
          test_value: t.testValue,
          test_unit: t.testUnit,
          reference_range: t.referenceRange
        }))
      };
      await biochemicalAPI.createBatch(payload);
      message.success('批量添加成功');
      setBatchModalVisible(false);
      fetchRecords(1, pagination.pageSize);
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      message.error(backendMsg || '批量添加失败');
    } finally {
      setBatchSubmitting(false);
    }
  };

  const parseImportFile = async (file) => {
    setImporting(true);
    setImportRows([]);
    setImportErrors([]);
    try {
      const res = await biochemicalAPI.parseImport(file);
      const rows = Array.isArray(res?.rows) ? res.rows : [];
      const errors = Array.isArray(res?.errors) ? res.errors : [];
      setImportRows(rows);
      setImportErrors(errors);
      if (errors.length > 0) {
        message.warning('文件解析存在问题，请先修正后再导入');
      } else if (rows.length === 0) {
        message.warning('未解析到可导入的行');
      } else {
        message.success(`解析成功：${rows.length} 行`);
      }
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      message.error(backendMsg || '解析失败');
    } finally {
      setImporting(false);
    }
  };

  const showImportModal = () => {
    setImportModalVisible(true);
    importForm.resetFields();
    setImportRows([]);
    setImportErrors([]);
    importForm.setFieldsValue({
      testDate: dayjs(),
      testType: '生化检查'
    });
  };

  const handleImportCreate = async () => {
    try {
      const values = await importForm.validateFields();
      const payload = {
        test_date: values.testDate.format('YYYY-MM-DD'),
        test_type: values.testType,
        tests: importRows
      };
      await biochemicalAPI.createBatch(payload);
      message.success('导入创建成功');
      setImportModalVisible(false);
      fetchRecords(1, pagination.pageSize);
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      if (backendMsg) {
        message.error(backendMsg);
      }
    }
  };

  // 获取状态标签
  const getStatusTag = (status) => {
    const statusMap = {
      normal: { color: 'green', text: '正常' },
      abnormal: { color: 'red', text: '异常' },
      borderline: { color: 'orange', text: '临界' }
    };
    const config = statusMap[status] || { color: 'default', text: '未知' };
    return <Tag color={config.color}>{config.text}</Tag>;
  };

  // 表格列定义
  const columns = [
    {
      title: '检查日期',
      dataIndex: 'testDate',
      key: 'testDate',
      render: (date) => dayjs(date).format('YYYY-MM-DD'),
      sorter: true
    },
    {
      title: '检查类型',
      dataIndex: 'testType',
      key: 'testType',
      ellipsis: true
    },
    {
      title: '项目',
      dataIndex: 'testName',
      key: 'testName',
      ellipsis: true
    },
    {
      title: '检查值',
      dataIndex: 'value',
      key: 'value',
      render: (value, record) => {
        const n =
          value !== null && value !== undefined && value !== '' && !Number.isNaN(Number(value))
            ? Number(value)
            : null;
        const display = n === null ? (value === null || value === undefined ? '' : String(value)) : n.toFixed(2);
        return `${display} ${record.unit || ''}`.trim();
      }
    },
    {
      title: '参考范围',
      dataIndex: 'referenceRange',
      key: 'referenceRange'
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: getStatusTag
    },
    {
      title: '备注',
      dataIndex: 'notes',
      key: 'notes',
      ellipsis: true
    },
    {
      title: '操作',
      key: 'action',
      width: 96,
      align: 'center',
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => showModal(record)}
          />
          <Popconfirm
            title="确定要删除这条记录吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      )
    }
  ];

  const selectedTemplate = templates.find((t) => String(t.id) === String(selectedTemplateId));
  const deleteTemplateDisabled = !selectedTemplateId || selectedTemplate?.is_public === true;

  return (
    <div style={{ padding: '24px' }}>
      {/* 统计卡片 */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={8}>
          <Card>
            <Statistic
              title="总检查次数"
              value={statistics.totalRecords}
              prefix={<FileTextOutlined />}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="异常指标数"
              value={statistics.abnormalCount}
              prefix={<AlertOutlined />}
              valueStyle={{ color: statistics.abnormalCount > 0 ? '#cf1322' : '#3f8600' }}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic
              title="最近检查"
              value={statistics.recentTestDate ? dayjs(statistics.recentTestDate).format('MM-DD') : '暂无'}
              prefix={<ExperimentOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* 主要内容卡片 */}
      <Card
        title="生化检查记录"
        extra={
          <Space>
            <Button icon={<UploadOutlined />} onClick={showImportModal}>
              导入(xlsx/csv)
            </Button>
            <Button icon={<PlusOutlined />} onClick={showBatchModal}>
              批量录入
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => showModal()}>
              添加记录
            </Button>
          </Space>
        }
      >
        {/* 搜索和筛选 */}
        <Row gutter={12} style={{ marginBottom: 12 }}>
          <Col xs={24} md={8}>
            <Input
              placeholder="搜索项目或备注"
              prefix={<SearchOutlined />}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              allowClear
            />
          </Col>
          <Col xs={24} md={8}>
            <RangePicker
              value={dateRange}
              onChange={setDateRange}
              placeholder={['开始日期', '结束日期']}
              style={{ width: '100%' }}
            />
          </Col>
        </Row>

        {/* 记录表格 */}
        <Table
          columns={columns}
          dataSource={records}
          rowKey="id"
          loading={loading}
          pagination={pagination}
          onChange={handleTableChange}
          scroll={{ x: 'max-content' }}
          size="small"
        />
      </Card>

      {/* 添加/编辑模态框 */}
      <Modal
        title={editingRecord ? '编辑生化检查记录' : '添加生化检查记录'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width="90%"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Row gutter={12}>
            <Col xs={24} md={8}>
              <Form.Item
                name="testDate"
                label="检查日期"
                rules={[{ required: true, message: '请选择检查日期' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item
                name="testType"
                label="检查类型"
                rules={[{ required: true, message: '请输入检查类型' }]}
              >
                <Input placeholder="如：血糖、血脂、肝功能等" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item
                name="testName"
                label="项目"
                rules={[{ required: true, message: '请输入项目' }]}
              >
                <Input placeholder="如：尿素、尿酸、ALT、AST 等" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={12}>
            <Col xs={24} md={8}>
              <Form.Item
                name="value"
                label="检查值"
                rules={[{ required: true, message: '请输入检查值' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="数值"
                  precision={2}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item
                name="unit"
                label="单位"
                rules={[{ required: true, message: '请选择单位' }]}
              >
                <Select placeholder="选择单位" showSearch loading={unitsLoading}>
                  {(Array.isArray(units) ? units : DEFAULT_UNITS).map((u) => (
                    <Option key={u.unit_code || u.unit_label} value={u.unit_label}>
                      {u.unit_label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="referenceRange"
            label="参考范围"
          >
            <Input placeholder="如：3.9-6.1 mmol/L" />
          </Form.Item>

          <Form.Item
            name="notes"
            label="备注"
          >
            <Input.TextArea
              rows={3}
              placeholder="记录医生建议、注意事项等"
            />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setModalVisible(false)}>
                取消
              </Button>
              {editingRecord ? (
                <Button
                  type="primary"
                  onClick={() => {
                    setSubmitMode('close');
                    form.submit();
                  }}
                >
                  更新
                </Button>
              ) : (
                <>
                  <Button
                    type="primary"
                    onClick={() => {
                      setSubmitMode('close');
                      form.submit();
                    }}
                  >
                    添加
                  </Button>
                  <Button
                    type="primary"
                    onClick={() => {
                      setSubmitMode('continue');
                      form.submit();
                    }}
                  >
                    继续添加
                  </Button>
                </>
              )}
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="批量录入生化检查"
        open={batchModalVisible}
        onCancel={() => setBatchModalVisible(false)}
        footer={null}
        width="95%"
      >
        <Form form={batchForm} layout="vertical" onFinish={handleBatchSubmit}>
          <Row gutter={12}>
            <Col xs={24} md={8}>
              <Form.Item
                name="testDate"
                label="检查日期"
                rules={[{ required: true, message: '请选择检查日期' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item
                name="testType"
                label="检查类型"
                rules={[{ required: true, message: '请输入检查类型' }]}
              >
                <Input placeholder="如：血糖、血脂、肝功能等" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item name="templateId" label="模板">
                <Select
                  placeholder="选择模板后自动填充"
                  allowClear
                  showSearch
                  optionFilterProp="label"
                  options={templates.map((t) => ({
                    value: t.id,
                    label: `${t.name}${t.is_public ? '（公用）' : ''}${t.test_type ? `（${t.test_type}）` : ''}`
                  }))}
                  onChange={(value) => {
                    if (!value) {
                      setSelectedTemplateId(null);
                      return;
                    }
                    setSelectedTemplateId(value);
                    applyTemplateToBatchForm(value);
                  }}
                />
              </Form.Item>
            </Col>
          </Row>

          <Space style={{ marginBottom: 8 }}>
            <Button icon={<SaveOutlined />} onClick={openSaveTemplateModal}>
              保存为模板
            </Button>
            <Popconfirm
              title="确定要删除这个模板吗？"
              okText="删除"
              cancelText="取消"
              onConfirm={() => deleteTemplate(selectedTemplateId)}
              disabled={deleteTemplateDisabled}
            >
              <Button danger icon={<DeleteOutlined />} disabled={deleteTemplateDisabled}>
                删除模板
              </Button>
            </Popconfirm>
          </Space>

          <Divider style={{ margin: '12px 0' }} />
          <Form.List name="tests">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <Row key={key} gutter={8} align="middle" style={{ marginBottom: 8 }}>
                    <Col xs={24} md={6}>
                      <Form.Item
                        {...restField}
                        name={[name, 'testName']}
                        rules={[{ required: true, message: '请输入项目' }]}
                        style={{ marginBottom: 0 }}
                      >
                        <Input placeholder="项目" />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={5}>
                      <Form.Item {...restField} name={[name, 'testValue']} style={{ marginBottom: 0 }}>
                        <InputNumber style={{ width: '100%' }} placeholder="结果" precision={2} />
                      </Form.Item>
                    </Col>
                    <Col xs={12} md={5}>
                      <Form.Item
                        {...restField}
                        name={[name, 'testUnit']}
                        rules={[{ required: true, message: '请选择单位' }]}
                        style={{ marginBottom: 0 }}
                      >
                        <Select placeholder="单位" showSearch loading={unitsLoading}>
                          {(Array.isArray(units) ? units : DEFAULT_UNITS).map((u) => (
                            <Option key={u.unit_code || u.unit_label} value={u.unit_label}>
                              {u.unit_label}
                            </Option>
                          ))}
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={7}>
                      <Form.Item {...restField} name={[name, 'referenceRange']} style={{ marginBottom: 0 }}>
                        <Input placeholder="参考值/范围" />
                      </Form.Item>
                    </Col>
                    <Col xs={4} md={1}>
                      {fields.length > 1 ? (
                        <Button
                          type="text"
                          icon={<MinusCircleOutlined />}
                          onClick={() => remove(name)}
                        />
                      ) : null}
                    </Col>
                  </Row>
                ))}
                <Space style={{ marginTop: 8 }}>
                  <Button
                    onClick={() => {
                      const defaultUnit = units?.[0]?.unit_label || DEFAULT_UNITS[0].unit_label;
                      add({ testName: '', testValue: undefined, testUnit: defaultUnit, referenceRange: '' });
                    }}
                  >
                    增加一行
                  </Button>
                </Space>
              </>
            )}
          </Form.List>

          <Divider style={{ margin: '12px 0' }} />
          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setBatchModalVisible(false)}>取消</Button>
              <Button type="primary" onClick={() => batchForm.submit()} loading={batchSubmitting}>
                提交批量
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="保存为模板"
        open={templateNameModalVisible}
        onCancel={() => {
          setTemplateNameModalVisible(false);
          setTemplateName('');
        }}
        onOk={saveCurrentBatchAsTemplate}
        okText="保存"
        cancelText="取消"
      >
        <Input
          placeholder="模板名称"
          value={templateName}
          onChange={(e) => setTemplateName(e.target.value)}
          onPressEnter={saveCurrentBatchAsTemplate}
        />
      </Modal>

      <Modal
        title="导入生化检查（xlsx/csv）"
        open={importModalVisible}
        onCancel={() => setImportModalVisible(false)}
        footer={null}
        width="95%"
      >
        <Form form={importForm} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="testDate"
                label="检查日期"
                rules={[{ required: true, message: '请选择检查日期' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="testType"
                label="检查类型"
                rules={[{ required: true, message: '请输入检查类型' }]}
              >
                <Input placeholder="如：血糖、血脂、肝功能等" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item label="选择文件">
            <Upload
              accept=".xlsx,.xls,.csv"
              maxCount={1}
              beforeUpload={(file) => {
                parseImportFile(file);
                return false;
              }}
              onRemove={() => {
                setImportRows([]);
                setImportErrors([]);
              }}
            >
              <Button icon={<UploadOutlined />} loading={importing}>
                选择并解析
              </Button>
            </Upload>
            <Text type="secondary">
              表头支持：项目｜结果｜参考值｜单位（也兼容部分英文/别名）
            </Text>
          </Form.Item>

          {importErrors.length > 0 ? (
            <Form.Item label="解析问题">
              <List
                size="small"
                dataSource={importErrors}
                renderItem={(item) => <List.Item>{item}</List.Item>}
              />
            </Form.Item>
          ) : null}

          {importRows.length > 0 ? (
            <>
              <Divider style={{ margin: '12px 0' }} />
              <Table
                rowKey={(_, idx) => idx}
                size="small"
                pagination={false}
                dataSource={importRows}
                columns={[
                  { title: '项目', dataIndex: 'test_name', key: 'test_name' },
                  { title: '结果', dataIndex: 'test_value', key: 'test_value' },
                  { title: '单位', dataIndex: 'test_unit', key: 'test_unit' },
                  { title: '参考值', dataIndex: 'reference_range', key: 'reference_range' },
                  { title: '备注', dataIndex: 'notes', key: 'notes', ellipsis: true }
                ]}
              />
            </>
          ) : null}

          <Divider style={{ margin: '12px 0' }} />
          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setImportModalVisible(false)}>取消</Button>
              <Button
                type="primary"
                onClick={handleImportCreate}
                disabled={importing || importRows.length === 0 || importErrors.length > 0}
              >
                导入并创建
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default BiochemicalTests;
