import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Form,
  Input,
  Button,
  Switch,
  Select,
  InputNumber,
  Space,
  message,
  Row,
  Col,
  Divider,
  Typography,
  Modal,
  List,
  Tag,
  Popconfirm
} from 'antd';
import {
  SettingOutlined,
  UserOutlined,
  BellOutlined,
  SecurityScanOutlined,
  ApiOutlined,
  SaveOutlined,
  PlusOutlined,
  EditOutlined,
  DeleteOutlined,
  WechatOutlined
} from '@ant-design/icons';
import { configAPI, reminderAPI, webhookAPI } from '../utils/api';
import { getUser, setUser } from '../utils/auth';

const { Title, Text } = Typography;
const { Option } = Select;

const Settings = () => {
  const [loading, setLoading] = useState(false);
  const [userForm] = Form.useForm();
  const [webhookForm] = Form.useForm();
  const [reminders, setReminders] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [webhookModalVisible, setWebhookModalVisible] = useState(false);
  const [editingWebhook, setEditingWebhook] = useState(null);
  const [systemConfig, setSystemConfig] = useState({
    aiAnalysisEnabled: true,
    autoAnalysisInterval: 7,
    dataRetentionDays: 365,
    notificationEnabled: true
  });

  // 获取用户信息
  const fetchUserInfo = useCallback(() => {
    const user = getUser();
    if (user) {
      userForm.setFieldsValue(user);
    }
  }, [userForm]);

  // 获取提醒设置
  const fetchReminders = useCallback(async () => {
    try {
      const response = await reminderAPI.getReminders();
      setReminders(response.data);
    } catch (error) {
      message.error('获取提醒设置失败');
    }
  }, []);

  // 获取Webhook设置
  const fetchWebhooks = useCallback(async () => {
    try {
      const response = await webhookAPI.getWebhooks();
      setWebhooks(response.data);
    } catch (error) {
      message.error('获取Webhook设置失败');
    }
  }, []);

  // 获取系统配置
  const fetchSystemConfig = useCallback(async () => {
    try {
      const response = await configAPI.getConfig();
      setSystemConfig(response.data);
    } catch (error) {
      message.error('获取系统配置失败');
    }
  }, []);

  useEffect(() => {
    fetchUserInfo();
    fetchReminders();
    fetchWebhooks();
    fetchSystemConfig();
  }, [fetchUserInfo, fetchReminders, fetchWebhooks, fetchSystemConfig]);

  // 更新用户信息
  const handleUserUpdate = async (values) => {
    setLoading(true);
    try {
      const response = await configAPI.updateProfile(values);
      setUser(response.data);
      userForm.setFieldsValue(response.data);
      message.success('用户信息更新成功');
    } catch (error) {
      message.error('更新用户信息失败');
    } finally {
      setLoading(false);
    }
  };


  const handleReminderToggle = async (item) => {
    try {
      await reminderAPI.toggleSetting(item.id);
      message.success(item.enabled ? '已关闭提醒' : '已启用提醒');
      fetchReminders();
    } catch (error) {
      message.error('切换提醒状态失败');
    }
  };


  // 显示Webhook设置模态框
  const showWebhookModal = (webhook = null) => {
    setEditingWebhook(webhook);
    setWebhookModalVisible(true);
    if (webhook) {
      webhookForm.setFieldsValue(webhook);
    } else {
      webhookForm.resetFields();
    }
  };

  // 处理Webhook设置提交
  const handleWebhookSubmit = async (values) => {
    try {
      if (editingWebhook) {
        await webhookAPI.updateWebhook(editingWebhook.id, values);
        message.success('更新Webhook设置成功');
      } else {
        await webhookAPI.createWebhook(values);
        message.success('添加Webhook设置成功');
      }

      setWebhookModalVisible(false);
      fetchWebhooks();
    } catch (error) {
      message.error(editingWebhook ? '更新Webhook设置失败' : '添加Webhook设置失败');
    }
  };

  // 删除Webhook设置
  const handleWebhookDelete = async (id) => {
    try {
      await webhookAPI.deleteWebhook(id);
      message.success('删除Webhook设置成功');
      fetchWebhooks();
    } catch (error) {
      message.error('删除Webhook设置失败');
    }
  };

  // 测试Webhook
  const testWebhook = async (webhook) => {
    try {
      await webhookAPI.testWebhook(webhook.id);
      message.success('Webhook测试成功');
    } catch (error) {
      message.error('Webhook测试失败');
    }
  };

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>
        <SettingOutlined /> 系统设置
      </Title>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          {/* 用户信息设置 */}
          <Card
            title={
              <Space>
                <UserOutlined />
                <span>用户信息</span>
              </Space>
            }
            style={{ marginBottom: 24 }}
          >
            <Form
              form={userForm}
              layout="vertical"
              onFinish={handleUserUpdate}
            >
              <Form.Item
                name="name"
                label="姓名"
                rules={[{ required: true, message: '请输入姓名' }]}
              >
                <Input />
              </Form.Item>

              <Form.Item
                name="phone"
                label="手机号"
                rules={[
                  { required: true, message: '请输入手机号' },
                  { pattern: /^1[3-9]\d{9}$/, message: '请输入有效的手机号' }
                ]}
              >
                <Input />
              </Form.Item>

              <Form.Item
                name="email"
                label="邮箱"
                rules={[
                  { type: 'email', message: '请输入有效的邮箱地址' }
                ]}
              >
                <Input />
              </Form.Item>

              <Form.Item
                name="gender"
                label="性别"
              >
                <Select>
                  <Option value="male">男</Option>
                  <Option value="female">女</Option>
                  <Option value="other">其他</Option>
                </Select>
              </Form.Item>

              <Form.Item>
                <Button
                  type="primary"
                  htmlType="submit"
                  loading={loading}
                  icon={<SaveOutlined />}
                >
                  保存用户信息
                </Button>
              </Form.Item>
            </Form>
          </Card>

          {/* 系统配置 */}
          <Card
            title={
              <Space>
                <SecurityScanOutlined />
                <span>系统配置</span>
              </Space>
            }
          >
            <Space direction="vertical" style={{ width: '100%' }}>
              <Row justify="space-between" align="middle">
                <Col>
                  <Text strong>启用AI分析</Text>
                  <br />
                  <Text type="secondary">自动生成健康分析报告</Text>
                </Col>
                <Col>
                  <Switch checked={systemConfig.aiAnalysisEnabled} disabled />
                </Col>
              </Row>

              <Divider />

              <Row justify="space-between" align="middle">
                <Col>
                  <Text strong>自动分析间隔（天）</Text>
                  <br />
                  <Text type="secondary">系统自动生成分析的间隔天数</Text>
                </Col>
                <Col>
                  <InputNumber min={1} max={30} value={systemConfig.autoAnalysisInterval} disabled />
                </Col>
              </Row>

              <Divider />

              <Row justify="space-between" align="middle">
                <Col>
                  <Text strong>数据保留天数</Text>
                  <br />
                  <Text type="secondary">历史数据保留的天数</Text>
                </Col>
                <Col>
                  <InputNumber min={30} max={3650} value={systemConfig.dataRetentionDays} disabled />
                </Col>
              </Row>

              <Divider />

              <Row justify="space-between" align="middle">
                <Col>
                  <Text strong>启用通知</Text>
                  <br />
                  <Text type="secondary">接收系统通知和提醒</Text>
                </Col>
                <Col>
                  <Switch checked={systemConfig.notificationEnabled} disabled />
                </Col>
              </Row>
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          {/* 提醒设置 */}
          <Card
            title={
              <Space>
                <BellOutlined />
                <span>提醒设置</span>
              </Space>
            }
            style={{ marginBottom: 24 }}
          >
            <List
              size="small"
              dataSource={reminders}
              renderItem={(item) => (
                <List.Item
                  actions={[
                    <Switch
                      checked={item.enabled}
                      onChange={() => handleReminderToggle(item)}
                    />
                  ]}
                >
                  <List.Item.Meta
                    title={
                      <Space>
                        <span>{item.title}</span>
                        <Tag color={item.enabled ? 'green' : 'default'}>
                          {item.enabled ? '启用' : '禁用'}
                        </Tag>
                      </Space>
                    }
                    description={`${item.time} - ${item.description}${Array.isArray(item.daysOfWeek) && item.daysOfWeek.length > 0 ? '（' + item.daysOfWeek.map(d => ['周日','周一','周二','周三','周四','周五','周六'][d]).join('、') + '）' : ''}`}
                  />
                </List.Item>
              )}
            />
          </Card>

          {/* Webhook设置 */}
          <Card
            title={
              <Space>
                <ApiOutlined />
                <span>Webhook设置</span>
              </Space>
            }
            extra={
              <Button
                type="primary"
                size="small"
                icon={<PlusOutlined />}
                onClick={() => showWebhookModal()}
              >
                添加Webhook
              </Button>
            }
          >
            <List
              size="small"
              dataSource={webhooks}
              renderItem={(item) => (
                <List.Item
                  actions={[
                    <Button
                      type="link"
                      size="small"
                      onClick={() => testWebhook(item)}
                    >
                      测试
                    </Button>,
                    <Button
                      type="link"
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => showWebhookModal(item)}
                    />,
                    <Popconfirm
                      title="确定要删除这个Webhook吗？"
                      onConfirm={() => handleWebhookDelete(item.id)}
                    >
                      <Button
                        type="link"
                        size="small"
                        danger
                        icon={<DeleteOutlined />}
                      />
                    </Popconfirm>
                  ]}
                >
                  <List.Item.Meta
                    avatar={<WechatOutlined style={{ color: '#52c41a' }} />}
                    title={
                      <Space>
                        <span>{item.name}</span>
                        <Tag color={item.enabled ? 'green' : 'default'}>
                          {item.enabled ? '启用' : '禁用'}
                        </Tag>
                      </Space>
                    }
                    description={item.url}
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>

      {/* Webhook设置模态框 */}
      <Modal
        title={editingWebhook ? '编辑Webhook' : '添加Webhook'}
        open={webhookModalVisible}
        onCancel={() => setWebhookModalVisible(false)}
        footer={null}
      >
        <Form
          form={webhookForm}
          layout="vertical"
          onFinish={handleWebhookSubmit}
        >
          <Form.Item
            name="name"
            label="Webhook名称"
            rules={[{ required: true, message: '请输入Webhook名称' }]}
          >
            <Input />
          </Form.Item>

          <Form.Item
            name="url"
            label="Webhook URL"
            rules={[
              { required: true, message: '请输入Webhook URL' },
              { type: 'url', message: '请输入有效的URL' }
            ]}
          >
            <Input placeholder="https://example.com/webhook" />
          </Form.Item>

          <Form.Item name="events" label="触发事件">
            <Select mode="multiple" allowClear>
              <Option value="health_record_created">健康记录创建</Option>
              <Option value="ai_analysis_completed">AI分析完成</Option>
              <Option value="abnormal_data_detected">异常数据检测</Option>
              <Option value="reminder_triggered">提醒触发</Option>
              <Option value="share_invite_created">共享邀请创建</Option>
              <Option value="share_invite_accepted">共享邀请接受</Option>
            </Select>
          </Form.Item>

          <Form.Item
            name="enabled"
            label="启用状态"
            valuePropName="checked"
          >
            <Switch />
          </Form.Item>

          <Form.Item style={{ marginBottom: 0, textAlign: 'right' }}>
            <Space>
              <Button onClick={() => setWebhookModalVisible(false)}>
                取消
              </Button>
              <Button type="primary" htmlType="submit">
                {editingWebhook ? '更新' : '添加'}
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default Settings;
