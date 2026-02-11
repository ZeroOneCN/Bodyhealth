import React, { useEffect, useState } from 'react';
import { Button, Card, Divider, Form, Input, Popconfirm, Space, Switch, Table, Typography, message } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { biochemicalAPI } from '../utils/api';

const { Title, Text } = Typography;

const AdminUnits = () => {
  const [loading, setLoading] = useState(false);
  const [units, setUnits] = useState([]);
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const res = await biochemicalAPI.getAdminUnits();
      setUnits(Array.isArray(res?.units) ? res.units : []);
    } catch (e) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onCreate = async (values) => {
    try {
      const label = String(values.unitLabel || '').trim();
      if (!label) {
        message.error('请输入单位');
        return;
      }
      await biochemicalAPI.createUnit({ unit_code: label, unit_label: label, is_enabled: true });
      message.success('单位已添加');
      form.resetFields();
      await load();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '添加单位失败');
    }
  };

  const onToggleEnabled = async (record, enabled) => {
    try {
      await biochemicalAPI.updateAdminUnit(record.id, { is_enabled: enabled });
      await load();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '更新失败');
    }
  };

  const onDelete = async (record) => {
    try {
      await biochemicalAPI.deleteUnit(record.id);
      message.success('单位已删除');
      await load();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '删除失败');
    }
  };

  return (
    <Card>
      <Space direction="vertical" style={{ width: '100%' }} size={16}>
        <div>
          <Title level={4} style={{ margin: 0 }}>单位库管理</Title>
          <Text type="secondary">前台下拉选择将同步这里启用的单位</Text>
        </div>

        <Form form={form} layout="vertical" onFinish={onCreate}>
          <Form.Item
            name="unitLabel"
            rules={[{ required: true, message: '请输入单位' }, { max: 50, message: '最多50个字符' }]}
          >
            <Input placeholder="如：μmol/L" />
          </Form.Item>
          <Space>
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />}>
              添加
            </Button>
          </Space>
        </Form>

        <Divider style={{ margin: '12px 0' }} />

        <Table
          rowKey="id"
          loading={loading}
          dataSource={units}
          pagination={{ pageSize: 10 }}
          size="small"
          columns={[
            { title: 'ID', dataIndex: 'id', width: 80 },
            { title: '单位', dataIndex: 'unit_label', ellipsis: true },
            {
              title: '启用',
              dataIndex: 'is_enabled',
              width: 120,
              render: (v, r) => (
                <Switch checked={!!v} onChange={(checked) => onToggleEnabled(r, checked)} />
              )
            },
            {
              title: '操作',
              key: 'action',
              width: 120,
              render: (_, record) => (
                <Popconfirm
                  title="确定删除该单位吗？"
                  onConfirm={() => onDelete(record)}
                  okText="确定"
                  cancelText="取消"
                >
                  <Button type="link" danger icon={<DeleteOutlined />}>
                    删除
                  </Button>
                </Popconfirm>
              )
            }
          ]}
        />
      </Space>
    </Card>
  );
};

export default AdminUnits;
