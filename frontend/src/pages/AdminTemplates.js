import React, { useEffect, useState } from 'react';
import { Button, Card, Col, Form, Input, Modal, Popconfirm, Row, Select, Space, Spin, Table, Typography, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { biochemicalAPI } from '../utils/api';

const { Title, Text } = Typography;
const { Option } = Select;

const emptyItem = () => ({ test_name: '', test_unit: '', reference_range: '' });

const normalizeItems = (items) => {
  let arr = items;
  if (typeof arr === 'string') {
    try {
      const parsed = JSON.parse(arr);
      arr = parsed;
    } catch (_) {
      arr = [];
    }
  }
  arr = Array.isArray(arr) ? arr : [];
  const cleaned = arr
    .map((it) => ({
      test_name: String(it?.test_name ?? it?.testName ?? it?.name ?? '').trim(),
      test_unit: String(it?.test_unit ?? it?.testUnit ?? it?.unit ?? '').trim(),
      reference_range: typeof (it?.reference_range ?? it?.referenceRange) === 'string'
        ? String(it?.reference_range ?? it?.referenceRange)
        : ((it?.reference_range ?? it?.referenceRange) ? String(it?.reference_range ?? it?.referenceRange) : '')
    }))
    .filter((it) => it.test_name.length > 0 && it.test_unit.length > 0);
  return cleaned.length > 0 ? cleaned : [emptyItem()];
};

const countItems = (items) => {
  let arr = items;
  if (typeof arr === 'string') {
    try {
      arr = JSON.parse(arr);
    } catch (_) {
      arr = [];
    }
  }
  arr = Array.isArray(arr) ? arr : [];
  return arr.filter((it) => String(it?.test_name ?? it?.testName ?? it?.name ?? '').trim().length > 0
    && String(it?.test_unit ?? it?.testUnit ?? it?.unit ?? '').trim().length > 0).length;
};

const AdminTemplates = () => {
  const [loading, setLoading] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [unitsLoading, setUnitsLoading] = useState(false);
  const [units, setUnits] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const res = await biochemicalAPI.getAdminTemplates();
      setTemplates(Array.isArray(res?.templates) ? res.templates : []);
    } catch (e) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const loadUnits = async () => {
    setUnitsLoading(true);
    try {
      const res = await biochemicalAPI.getUnits();
      setUnits(Array.isArray(res?.units) ? res.units : []);
    } catch (e) {
      setUnits([]);
    } finally {
      setUnitsLoading(false);
    }
  };

  useEffect(() => {
    loadUnits();
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const isSkeleton = !!(editing?.id && !editing?.name && !editing?.test_type && !editing?.items);
    if (modalLoading && isSkeleton) return;
    if (editing?.id) {
      form.setFieldsValue({
        name: editing?.name || '',
        test_type: editing?.test_type || '',
        items: normalizeItems(editing?.items)
      });
      return;
    }
    form.setFieldsValue({ name: '', test_type: '', items: [emptyItem()] });
  }, [modalOpen, modalLoading, editing, form]);

  const openCreate = () => {
    setEditing(null);
    setModalLoading(false);
    setModalOpen(true);
  };

  const openEdit = async (record) => {
    const id = record?.id;
    if (!id) {
      setEditing(record);
      setModalLoading(false);
      setModalOpen(true);
      return;
    }

    setEditing(record);
    setModalLoading(true);
    setModalOpen(true);

    try {
      const res = await biochemicalAPI.getAdminTemplate(id);
      const tmpl = res?.template || record;
      const merged = {
        ...record,
        ...tmpl,
        items: (Array.isArray(tmpl?.items) && tmpl.items.length > 0) ? tmpl.items : record?.items
      };
      setEditing(merged);
    } catch (e) {
      message.error(e?.response?.data?.error || '获取模板详情失败');
      setEditing(record);
    } finally {
      setModalLoading(false);
    }
  };

  const onSubmit = async () => {
    try {
      const values = await form.validateFields();
      const payload = {
        name: String(values.name || '').trim(),
        test_type: String(values.test_type || '').trim(),
        items: (values.items || [])
          .map((it) => ({
            test_name: String(it?.test_name || '').trim(),
            test_unit: String(it?.test_unit || '').trim(),
            reference_range: typeof it?.reference_range === 'string' ? it.reference_range.trim() : undefined
          }))
          .filter((it) => it.test_name.length > 0 && it.test_unit.length > 0)
      };

      if (payload.items.length === 0) {
        message.error('请至少填写1条模板项目（项目名称+单位）');
        return;
      }

      if (editing?.id) {
        await biochemicalAPI.updateAdminTemplate(editing.id, payload);
        message.success('已更新');
      } else {
        await biochemicalAPI.createAdminTemplate(payload);
        message.success('已创建');
      }

      setModalOpen(false);
      setEditing(null);
      setModalLoading(false);
      await load();
    } catch (e) {
    }
  };

  const onDelete = async (record) => {
    try {
      await biochemicalAPI.deleteAdminTemplate(record.id);
      message.success('已删除');
      await load();
    } catch (e) {
    }
  };

  const columns = ([
    { title: 'ID', dataIndex: 'id', width: 80 },
    { title: '模板名称', dataIndex: 'name', ellipsis: true },
    { title: '检查类型', dataIndex: 'test_type', width: 180, ellipsis: true },
    {
      title: '项目数',
      width: 90,
      render: (_, r) => <Text>{countItems(r?.items)}</Text>
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      width: 170,
      render: (v) => <Text type="secondary">{v ? String(v).replace('T', ' ').slice(0, 19) : '-'}</Text>
    },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      render: (_, r) => (
        <Space>
          <Button size="small" onClick={() => openEdit(r)}>编辑</Button>
          <Popconfirm
            title="确认删除该公用模板？"
            okText="删除"
            okButtonProps={{ danger: true }}
            cancelText="取消"
            onConfirm={() => onDelete(r)}
          >
            <Button size="small" danger>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]);

  return (
    <Card>
      <Space direction="vertical" style={{ width: '100%' }} size={16}>
        <Space style={{ width: '100%', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div>
            <Title level={4} style={{ margin: 0 }}>公用模板管理</Title>
            <Text type="secondary">仅管理员可见</Text>
          </div>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            新建公用模板
          </Button>
        </Space>

        <Table
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={templates}
          pagination={{ pageSize: 10 }}
          scroll={{ x: 'max-content' }}
          size="small"
        />
      </Space>

      <Modal
        title={editing ? '编辑公用模板' : '新建公用模板'}
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          setEditing(null);
          setModalLoading(false);
        }}
        onOk={onSubmit}
        okText={editing ? '保存' : '创建'}
        cancelText="取消"
        width="95%"
        confirmLoading={modalLoading}
        destroyOnClose
      >
        <Spin spinning={modalLoading}>
          <Form form={form} layout="vertical" preserve={false}>
            <Row gutter={[12, 12]}>
              <Col xs={24} md={16}>
                <Form.Item
                  label="模板名称"
                  name="name"
                  rules={[{ required: true, message: '请输入模板名称' }, { max: 100, message: '最多100个字符' }]}
                >
                  <Input placeholder="例如：肝功能/血脂/肾功能" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  label="检查类型"
                  name="test_type"
                  rules={[{ required: true, message: '请输入检查类型' }, { max: 100, message: '最多100个字符' }]}
                >
                  <Input placeholder="例如：生化检查" style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>

            <Form.List name="items">
              {(fields, { add, remove }) => (
                <Space direction="vertical" style={{ width: '100%' }} size={8}>
                  <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                    <Text strong>模板项目</Text>
                    <Button onClick={() => add(emptyItem())}>添加一行</Button>
                  </Space>

                  {fields.map(({ key, name, ...restField }) => (
                    <Row key={key} gutter={[8, 8]} align="middle">
                      <Col xs={24} md={10}>
                        <Form.Item
                          {...restField}
                          name={[name, 'test_name']}
                          rules={[{ required: true, message: '项目名称必填' }, { max: 100, message: '最多100个字符' }]}
                          style={{ marginBottom: 0 }}
                        >
                          <Input placeholder="项目名称" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'test_unit']}
                          rules={[{ required: true, message: '单位必填' }, { max: 20, message: '最多20个字符' }]}
                          style={{ marginBottom: 0 }}
                        >
                          <Select placeholder="单位" showSearch loading={unitsLoading}>
                            {units.map((u) => (
                              <Option key={u.id ?? u.unit_code ?? u.unit_label} value={u.unit_label}>
                                {u.unit_label}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'reference_range']}
                          rules={[{ max: 100, message: '最多100个字符' }]}
                          style={{ marginBottom: 0 }}
                        >
                          <Input placeholder="参考范围（可选）" />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={2}>
                        <Button
                          danger
                          onClick={() => remove(name)}
                          disabled={fields.length <= 1}
                          style={{ width: '100%' }}
                        >
                          删除
                        </Button>
                      </Col>
                    </Row>
                  ))}
                </Space>
              )}
            </Form.List>
          </Form>
        </Spin>
      </Modal>
    </Card>
  );
};

export default AdminTemplates;
