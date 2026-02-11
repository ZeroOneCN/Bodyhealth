import React, { useEffect, useState } from 'react';
import { Button, Card, Col, Form, Input, InputNumber, Row, Space, Switch, Typography, message } from 'antd';
import { SaveOutlined } from '@ant-design/icons';
import { configAPI } from '../utils/api';

const { Title, Text } = Typography;

const AdminSystemConfig = () => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const load = async () => {
    setLoading(true);
    try {
      const res = await configAPI.getSystemConfigs();
      form.setFieldsValue(res?.data || {});
    } catch (e) {
      message.error('加载系统配置失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const configs = [
        { config_key: 'threshold_bp_systolic_low', config_value: String(values.thresholdBpSystolicLow) },
        { config_key: 'threshold_bp_systolic_high', config_value: String(values.thresholdBpSystolicHigh) },
        { config_key: 'threshold_bp_diastolic_low', config_value: String(values.thresholdBpDiastolicLow) },
        { config_key: 'threshold_bp_diastolic_high', config_value: String(values.thresholdBpDiastolicHigh) },
        { config_key: 'threshold_blood_sugar_low', config_value: String(values.thresholdBloodSugarLow) },
        { config_key: 'threshold_blood_sugar_high', config_value: String(values.thresholdBloodSugarHigh) },
        { config_key: 'threshold_weight_change_pct', config_value: String(values.thresholdWeightChangePct) },
        { config_key: 'default_reminder_time', config_value: String(values.defaultReminderTime || '20:00') },
        { config_key: 'default_reminder_frequency_days', config_value: String(values.defaultReminderFrequencyDays) },
        { config_key: 'default_reminder_enabled', config_value: values.defaultReminderEnabled ? 'true' : 'false' },
        { config_key: 'weekly_report_cron', config_value: String(values.weeklyReportCron || '0 20 * * 0') },
        { config_key: 'ai_daily_limit', config_value: String(values.aiDailyLimit) },
        { config_key: 'ai_nutrition_daily_limit', config_value: String(values.aiNutritionDailyLimit) },
        { config_key: 'webhook_min_interval_seconds', config_value: String(values.webhookMinIntervalSeconds) },
        { config_key: 'deepseek_api_url', config_value: String(values.deepseekApiUrl || '') },
        { config_key: 'deepseek_api_key', config_value: String(values.deepseekApiKey || '') }
      ];
      await configAPI.batchSetConfigs({ configs });
      message.success('系统配置已更新');
    } catch (e) {
      if (e?.errorFields) return;
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      message.error(backendMsg || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card loading={loading}>
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <div>
          <Title level={4} style={{ margin: 0 }}>系统配置管理</Title>
          <Text type="secondary">管理员统一维护阈值与默认策略</Text>
        </div>

        <Form form={form} layout="vertical">
          <Card size="small" title="健康阈值">
            <Row gutter={[12, 12]}>
              <Col xs={24} md={12}>
                <Form.Item name="thresholdBpSystolicLow" label="收缩压下限">
                  <InputNumber min={0} max={300} step={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="thresholdBpSystolicHigh" label="收缩压上限">
                  <InputNumber min={0} max={300} step={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="thresholdBpDiastolicLow" label="舒张压下限">
                  <InputNumber min={0} max={200} step={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="thresholdBpDiastolicHigh" label="舒张压上限">
                  <InputNumber min={0} max={200} step={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="thresholdBloodSugarLow" label="血糖下限">
                  <InputNumber min={0} max={50} step={0.1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="thresholdBloodSugarHigh" label="血糖上限">
                  <InputNumber min={0} max={50} step={0.1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="thresholdWeightChangePct" label="体重波动阈值(%)">
                  <InputNumber min={0} max={100} step={0.1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          <Card size="small" title="提醒与周报" style={{ marginTop: 16 }}>
            <Row gutter={[12, 12]}>
              <Col xs={24} md={12}>
                <Form.Item name="defaultReminderTime" label="默认提醒时间">
                  <Input placeholder="例如 20:00" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="defaultReminderFrequencyDays" label="默认提醒频率(天)">
                  <InputNumber min={1} max={365} step={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="defaultReminderEnabled" label="默认提醒启用" valuePropName="checked">
                  <Switch />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="weeklyReportCron" label="周报 Cron">
                  <Input placeholder="0 20 * * 0" />
                </Form.Item>
              </Col>
            </Row>
          </Card>
          
          <Card size="small" title="AI 配额与 Webhook 频控" style={{ marginTop: 16 }}>
            <Row gutter={[12, 12]}>
              <Col xs={24} md={12}>
                <Form.Item name="aiDailyLimit" label="AI 分析每日配额">
                  <InputNumber min={0} max={10000} step={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="aiNutritionDailyLimit" label="AI 营养分析每日配额">
                  <InputNumber min={0} max={10000} step={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="webhookMinIntervalSeconds" label="Webhook 最小发送间隔(秒)">
                  <InputNumber min={0} max={86400} step={1} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
          </Card>

          <Card size="small" title="DeepSeek 配置" style={{ marginTop: 16 }}>
            <Row gutter={[12, 12]}>
              <Col xs={24} md={12}>
                <Form.Item name="deepseekApiUrl" label="DeepSeek API 地址">
                  <Input placeholder="https://api.deepseek.com" />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="deepseekApiKey" label="DeepSeek API Key">
                  <Input.Password placeholder="以 sk- 开头" />
                </Form.Item>
              </Col>
            </Row>
          </Card>
        </Form>

        <div style={{ textAlign: 'right' }}>
          <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={onSave}>
            保存配置
          </Button>
        </div>
      </Space>
    </Card>
  );
};

export default AdminSystemConfig;
