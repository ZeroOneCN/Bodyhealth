// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Save } from 'lucide-react';
import { configAPI } from '../utils/api';

const AdminSystemConfig = () => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [alertMessage, setAlertMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 表单状态
  const [formData, setFormData] = useState({
    thresholdBpSystolicLow: '',
    thresholdBpSystolicHigh: '',
    thresholdBpDiastolicLow: '',
    thresholdBpDiastolicHigh: '',
    thresholdBloodSugarLow: '',
    thresholdBloodSugarHigh: '',
    thresholdWeightChangePct: '',
    defaultReminderTime: '',
    defaultReminderFrequencyDays: '',
    defaultReminderEnabled: false,
    weeklyReportCron: '',
    aiDailyLimit: '',
    aiNutritionDailyLimit: '',
    webhookMinIntervalSeconds: '',
    deepseekApiUrl: '',
    deepseekApiKey: ''
  });

  const updateField = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await configAPI.getSystemConfigs();
      const data = res?.data || {};
      setFormData({
        thresholdBpSystolicLow: data.thresholdBpSystolicLow ?? '',
        thresholdBpSystolicHigh: data.thresholdBpSystolicHigh ?? '',
        thresholdBpDiastolicLow: data.thresholdBpDiastolicLow ?? '',
        thresholdBpDiastolicHigh: data.thresholdBpDiastolicHigh ?? '',
        thresholdBloodSugarLow: data.thresholdBloodSugarLow ?? '',
        thresholdBloodSugarHigh: data.thresholdBloodSugarHigh ?? '',
        thresholdWeightChangePct: data.thresholdWeightChangePct ?? '',
        defaultReminderTime: data.defaultReminderTime ?? '',
        defaultReminderFrequencyDays: data.defaultReminderFrequencyDays ?? '',
        defaultReminderEnabled: data.defaultReminderEnabled === 'true' || data.defaultReminderEnabled === true,
        weeklyReportCron: data.weeklyReportCron ?? '',
        aiDailyLimit: data.aiDailyLimit ?? '',
        aiNutritionDailyLimit: data.aiNutritionDailyLimit ?? '',
        webhookMinIntervalSeconds: data.webhookMinIntervalSeconds ?? '',
        deepseekApiUrl: data.deepseekApiUrl ?? '',
        deepseekApiKey: data.deepseekApiKey ?? ''
      });
    } catch (e) {
      setAlertMessage({ type: 'error', text: '加载系统配置失败' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // 自动隐藏提示消息
  useEffect(() => {
    if (alertMessage) {
      const timer = setTimeout(() => setAlertMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [alertMessage]);

  const onSave = async () => {
    try {
      setSaving(true);
      const configs = [
        { config_key: 'threshold_bp_systolic_low', config_value: String(formData.thresholdBpSystolicLow) },
        { config_key: 'threshold_bp_systolic_high', config_value: String(formData.thresholdBpSystolicHigh) },
        { config_key: 'threshold_bp_diastolic_low', config_value: String(formData.thresholdBpDiastolicLow) },
        { config_key: 'threshold_bp_diastolic_high', config_value: String(formData.thresholdBpDiastolicHigh) },
        { config_key: 'threshold_blood_sugar_low', config_value: String(formData.thresholdBloodSugarLow) },
        { config_key: 'threshold_blood_sugar_high', config_value: String(formData.thresholdBloodSugarHigh) },
        { config_key: 'threshold_weight_change_pct', config_value: String(formData.thresholdWeightChangePct) },
        { config_key: 'default_reminder_time', config_value: String(formData.defaultReminderTime || '20:00') },
        { config_key: 'default_reminder_frequency_days', config_value: String(formData.defaultReminderFrequencyDays) },
        { config_key: 'default_reminder_enabled', config_value: formData.defaultReminderEnabled ? 'true' : 'false' },
        { config_key: 'weekly_report_cron', config_value: String(formData.weeklyReportCron || '0 20 * * 0') },
        { config_key: 'ai_daily_limit', config_value: String(formData.aiDailyLimit) },
        { config_key: 'ai_nutrition_daily_limit', config_value: String(formData.aiNutritionDailyLimit) },
        { config_key: 'webhook_min_interval_seconds', config_value: String(formData.webhookMinIntervalSeconds) },
        { config_key: 'deepseek_api_url', config_value: String(formData.deepseekApiUrl || '') },
        { config_key: 'deepseek_api_key', config_value: String(formData.deepseekApiKey || '') }
      ];
      await configAPI.batchSetConfigs({ configs });
      setAlertMessage({ type: 'success', text: '系统配置已更新' });
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      setAlertMessage({ type: 'error', text: backendMsg || '保存失败' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            <span className="ml-2">加载中...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* 提示消息 */}
      {alertMessage && (
        <div className={`p-4 rounded-md ${alertMessage.type === 'success' ? 'bg-green-100 text-green-800 border border-green-300' : 'bg-red-100 text-red-800 border border-red-300'}`}>
          {alertMessage.text}
        </div>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg m-0">系统配置管理</CardTitle>
          <CardDescription>管理员统一维护阈值与默认策略</CardDescription>
        </CardHeader>
      </Card>

      {/* 健康阈值 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">健康阈值</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="thresholdBpSystolicLow">收缩压下限</Label>
              <Input
                id="thresholdBpSystolicLow"
                type="number"
                min={0}
                max={300}
                step={1}
                value={formData.thresholdBpSystolicLow}
                onChange={(e) => updateField('thresholdBpSystolicLow', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="thresholdBpSystolicHigh">收缩压上限</Label>
              <Input
                id="thresholdBpSystolicHigh"
                type="number"
                min={0}
                max={300}
                step={1}
                value={formData.thresholdBpSystolicHigh}
                onChange={(e) => updateField('thresholdBpSystolicHigh', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="thresholdBpDiastolicLow">舒张压下限</Label>
              <Input
                id="thresholdBpDiastolicLow"
                type="number"
                min={0}
                max={200}
                step={1}
                value={formData.thresholdBpDiastolicLow}
                onChange={(e) => updateField('thresholdBpDiastolicLow', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="thresholdBpDiastolicHigh">舒张压上限</Label>
              <Input
                id="thresholdBpDiastolicHigh"
                type="number"
                min={0}
                max={200}
                step={1}
                value={formData.thresholdBpDiastolicHigh}
                onChange={(e) => updateField('thresholdBpDiastolicHigh', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="thresholdBloodSugarLow">血糖下限</Label>
              <Input
                id="thresholdBloodSugarLow"
                type="number"
                min={0}
                max={50}
                step={0.1}
                value={formData.thresholdBloodSugarLow}
                onChange={(e) => updateField('thresholdBloodSugarLow', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="thresholdBloodSugarHigh">血糖上限</Label>
              <Input
                id="thresholdBloodSugarHigh"
                type="number"
                min={0}
                max={50}
                step={0.1}
                value={formData.thresholdBloodSugarHigh}
                onChange={(e) => updateField('thresholdBloodSugarHigh', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="thresholdWeightChangePct">体重波动阈值(%)</Label>
              <Input
                id="thresholdWeightChangePct"
                type="number"
                min={0}
                max={100}
                step={0.1}
                value={formData.thresholdWeightChangePct}
                onChange={(e) => updateField('thresholdWeightChangePct', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 提醒与周报 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">提醒与周报</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="defaultReminderTime">默认提醒时间</Label>
              <Input
                id="defaultReminderTime"
                placeholder="例如 20:00"
                value={formData.defaultReminderTime}
                onChange={(e) => updateField('defaultReminderTime', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="defaultReminderFrequencyDays">默认提醒频率(天)</Label>
              <Input
                id="defaultReminderFrequencyDays"
                type="number"
                min={1}
                max={365}
                step={1}
                value={formData.defaultReminderFrequencyDays}
                onChange={(e) => updateField('defaultReminderFrequencyDays', e.target.value)}
              />
            </div>
            <div className="space-y-2 flex items-center justify-between">
              <Label htmlFor="defaultReminderEnabled">默认提醒启用</Label>
              <Switch
                id="defaultReminderEnabled"
                checked={formData.defaultReminderEnabled}
                onCheckedChange={(checked) => updateField('defaultReminderEnabled', checked)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="weeklyReportCron">周报 Cron</Label>
              <Input
                id="weeklyReportCron"
                placeholder="0 20 * * 0"
                value={formData.weeklyReportCron}
                onChange={(e) => updateField('weeklyReportCron', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* AI 配额与 Webhook 频控 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">AI 配额与 Webhook 频控</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="aiDailyLimit">AI 分析每日配额</Label>
              <Input
                id="aiDailyLimit"
                type="number"
                min={0}
                max={10000}
                step={1}
                value={formData.aiDailyLimit}
                onChange={(e) => updateField('aiDailyLimit', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="aiNutritionDailyLimit">AI 营养分析每日配额</Label>
              <Input
                id="aiNutritionDailyLimit"
                type="number"
                min={0}
                max={10000}
                step={1}
                value={formData.aiNutritionDailyLimit}
                onChange={(e) => updateField('aiNutritionDailyLimit', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="webhookMinIntervalSeconds">Webhook 最小发送间隔(秒)</Label>
              <Input
                id="webhookMinIntervalSeconds"
                type="number"
                min={0}
                max={86400}
                step={1}
                value={formData.webhookMinIntervalSeconds}
                onChange={(e) => updateField('webhookMinIntervalSeconds', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* DeepSeek 配置 */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">DeepSeek 配置</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="deepseekApiUrl">DeepSeek API 地址</Label>
              <Input
                id="deepseekApiUrl"
                placeholder="https://api.deepseek.com"
                value={formData.deepseekApiUrl}
                onChange={(e) => updateField('deepseekApiUrl', e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deepseekApiKey">DeepSeek API Key</Label>
              <Input
                id="deepseekApiKey"
                type="password"
                placeholder="以 sk- 开头"
                value={formData.deepseekApiKey}
                onChange={(e) => updateField('deepseekApiKey', e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 保存按钮 */}
      <div className="flex justify-end">
        <Button onClick={onSave} disabled={saving}>
          {saving ? (
            <>
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
              保存中...
            </>
          ) : (
            <>
              <Save className="mr-2 h-4 w-4" />
              保存配置
            </>
          )}
        </Button>
      </div>
    </div>
  );
};

export default AdminSystemConfig;