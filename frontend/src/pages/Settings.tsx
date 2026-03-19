// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Settings,
  User,
  Bell,
  Shield,
  Webhook,
  Save,
  Plus,
  Edit,
  Trash2,
  MessageCircle,
  Download
} from 'lucide-react';
import { configAPI, reminderAPI, webhookAPI, exportAPI } from '../utils/api';
import { getUser, setUser } from '../utils/auth';

const SettingsPage = () => {
  const [loading, setLoading] = useState(false);
  const [reminders, setReminders] = useState([]);
  const [webhooks, setWebhooks] = useState([]);
  const [webhookModalVisible, setWebhookModalVisible] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [webhookToDelete, setWebhookToDelete] = useState(null);
  const [editingWebhook, setEditingWebhook] = useState(null);
  const [systemConfig, setSystemConfig] = useState({
    aiAnalysisEnabled: true,
    autoAnalysisInterval: 7,
    dataRetentionDays: 365,
    notificationEnabled: true
  });

  // 用户表单状态
  const [userForm, setUserForm] = useState({
    name: '',
    phone: '',
    email: '',
    gender: ''
  });

  // Webhook表单状态
  const [webhookForm, setWebhookForm] = useState({
    name: '',
    url: '',
    events: [],
    enabled: true
  });

  // Toast 消息状态
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  // 获取用户信息
  const fetchUserInfo = useCallback(() => {
    const user = getUser();
    if (user) {
      setUserForm({
        name: user.name || '',
        phone: user.phone || '',
        email: user.email || '',
        gender: user.gender || ''
      });
    }
  }, []);

  // 获取提醒设置
  const fetchReminders = useCallback(async () => {
    try {
      const response = await reminderAPI.getReminders();
      setReminders(response.data);
    } catch (error) {
      showToast('获取提醒设置失败', 'error');
    }
  }, []);

  // 获取Webhook设置
  const fetchWebhooks = useCallback(async () => {
    try {
      const response = await webhookAPI.getWebhooks();
      setWebhooks(response.data);
    } catch (error) {
      showToast('获取Webhook设置失败', 'error');
    }
  }, []);

  // 获取系统配置
  const fetchSystemConfig = useCallback(async () => {
    try {
      const response = await configAPI.getConfig();
      setSystemConfig(response.data);
    } catch (error) {
      showToast('获取系统配置失败', 'error');
    }
  }, []);

  useEffect(() => {
    fetchUserInfo();
    fetchReminders();
    fetchWebhooks();
    fetchSystemConfig();
  }, [fetchUserInfo, fetchReminders, fetchWebhooks, fetchSystemConfig]);

  // 更新用户信息
  const handleUserUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await configAPI.updateProfile(userForm);
      setUser(response.data);
      setUserForm({
        name: response.data.name || '',
        phone: response.data.phone || '',
        email: response.data.email || '',
        gender: response.data.gender || ''
      });
      showToast('用户信息更新成功');
    } catch (error) {
      showToast('更新用户信息失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReminderToggle = async (item) => {
    try {
      await reminderAPI.toggleSetting(item.id);
      showToast(item.enabled ? '已关闭提醒' : '已启用提醒');
      fetchReminders();
    } catch (error) {
      showToast('切换提醒状态失败', 'error');
    }
  };

  // 显示Webhook设置模态框
  const showWebhookModal = (webhook = null) => {
    setEditingWebhook(webhook);
    setWebhookModalVisible(true);
    if (webhook) {
      setWebhookForm({
        name: webhook.name || '',
        url: webhook.url || '',
        events: webhook.events || [],
        enabled: webhook.enabled !== undefined ? webhook.enabled : true
      });
    } else {
      setWebhookForm({
        name: '',
        url: '',
        events: [],
        enabled: true
      });
    }
  };

  // 处理Webhook设置提交
  const handleWebhookSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingWebhook) {
        await webhookAPI.updateWebhook(editingWebhook.id, webhookForm);
        showToast('更新Webhook设置成功');
      } else {
        await webhookAPI.createWebhook(webhookForm);
        showToast('添加Webhook设置成功');
      }

      setWebhookModalVisible(false);
      fetchWebhooks();
    } catch (error) {
      showToast(editingWebhook ? '更新Webhook设置失败' : '添加Webhook设置失败', 'error');
    }
  };

  // 删除Webhook设置
  const handleWebhookDelete = async () => {
    if (!webhookToDelete) return;
    try {
      await webhookAPI.deleteWebhook(webhookToDelete.id);
      showToast('删除Webhook设置成功');
      setDeleteConfirmOpen(false);
      setWebhookToDelete(null);
      fetchWebhooks();
    } catch (error) {
      showToast('删除Webhook设置失败', 'error');
    }
  };

  // 测试Webhook
  const testWebhook = async (webhook) => {
    try {
      await webhookAPI.testWebhook(webhook.id);
      showToast('Webhook测试成功');
    } catch (error) {
      showToast('Webhook测试失败', 'error');
    }
  };

  // 数据导出
  const handleExport = async (type: 'health' | 'sleep' | 'meals' | 'biochemical' | 'all') => {
    try {
      let response;
      const format = 'csv';
      
      switch (type) {
        case 'health':
          response = await exportAPI.exportHealth({ format });
          break;
        case 'sleep':
          response = await exportAPI.exportSleep({ format });
          break;
        case 'meals':
          response = await exportAPI.exportMeals({ format });
          break;
        case 'biochemical':
          response = await exportAPI.exportBiochemical({ format });
          break;
        case 'all':
          response = await exportAPI.exportAll({ format });
          break;
      }
      
      // 创建下载链接
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${type}_records_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      
      showToast('数据导出成功');
    } catch (error) {
      showToast('数据导出失败', 'error');
    }
  };

  const dayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

  return (
    <div className="p-6">
      {/* Toast 消息 */}
      {toast.show && (
        <div className="fixed top-4 right-4 z-50">
          <Alert variant={toast.type === 'error' ? 'destructive' : 'default'} className="w-80">
            <AlertDescription>{toast.message}</AlertDescription>
          </Alert>
        </div>
      )}

      <h1 className="text-2xl font-bold mb-6 flex items-center gap-2">
        <Settings className="w-6 h-6" />
        系统设置
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 左侧列 */}
        <div className="space-y-6">
          {/* 用户信息设置 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="w-5 h-5" />
                用户信息
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleUserUpdate} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name" required>姓名</Label>
                  <Input
                    id="name"
                    value={userForm.name}
                    onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone" required>手机号</Label>
                  <Input
                    id="phone"
                    value={userForm.phone}
                    onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                    required
                    pattern="1[3-9]\d{9}"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">邮箱</Label>
                  <Input
                    id="email"
                    type="email"
                    value={userForm.email}
                    onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="gender">性别</Label>
                  <Select
                    value={userForm.gender}
                    onValueChange={(value) => setUserForm({ ...userForm, gender: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="请选择性别" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">男</SelectItem>
                      <SelectItem value="female">女</SelectItem>
                      <SelectItem value="other">其他</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button type="submit" disabled={loading} className="w-full">
                  <Save className="w-4 h-4 mr-2" />
                  {loading ? '保存中...' : '保存用户信息'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* 系统配置 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5" />
                系统配置
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">启用AI分析</p>
                    <p className="text-sm text-muted-foreground">自动生成健康分析报告</p>
                  </div>
                  <Switch checked={systemConfig.aiAnalysisEnabled} disabled />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">自动分析间隔（天）</p>
                    <p className="text-sm text-muted-foreground">系统自动生成分析的间隔天数</p>
                  </div>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={systemConfig.autoAnalysisInterval}
                    disabled
                    className="w-20"
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">数据保留天数</p>
                    <p className="text-sm text-muted-foreground">历史数据保留的天数</p>
                  </div>
                  <Input
                    type="number"
                    min={30}
                    max={3650}
                    value={systemConfig.dataRetentionDays}
                    disabled
                    className="w-20"
                  />
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">启用通知</p>
                    <p className="text-sm text-muted-foreground">接收系统通知和提醒</p>
                  </div>
                  <Switch checked={systemConfig.notificationEnabled} disabled />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 数据导出 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Download className="w-5 h-5" />
                数据导出
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  导出您的健康数据，支持 CSV 和 JSON 格式
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Button 
                    variant="outline" 
                    onClick={() => handleExport('health')}
                    className="flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    健康记录
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => handleExport('sleep')}
                    className="flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    睡眠记录
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => handleExport('meals')}
                    className="flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    饮食记录
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => handleExport('biochemical')}
                    className="flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    生化检查
                  </Button>
                </div>
                <Separator />
                <Button 
                  onClick={() => handleExport('all')}
                  className="w-full flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  导出全部数据
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 右侧列 */}
        <div className="space-y-6">
          {/* 提醒设置 */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="w-5 h-5" />
                提醒设置
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-4">
                {reminders.map((item) => (
                  <li key={item.id} className="flex items-center justify-between py-2 border-b last:border-b-0">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{item.title}</span>
                        <Badge variant={item.enabled ? 'default' : 'secondary'}>
                          {item.enabled ? '启用' : '禁用'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {item.time} - {item.description}
                        {Array.isArray(item.daysOfWeek) && item.daysOfWeek.length > 0 && (
                          <span>（{item.daysOfWeek.map(d => dayNames[d]).join('、')}）</span>
                        )}
                      </p>
                    </div>
                    <Switch
                      checked={item.enabled}
                      onCheckedChange={() => handleReminderToggle(item)}
                    />
                  </li>
                ))}
                {reminders.length === 0 && (
                  <p className="text-center text-muted-foreground py-4">暂无提醒设置</p>
                )}
              </ul>
            </CardContent>
          </Card>

          {/* Webhook设置 */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Webhook className="w-5 h-5" />
                Webhook设置
              </CardTitle>
              <Button size="sm" onClick={() => showWebhookModal()}>
                <Plus className="w-4 h-4 mr-1" />
                添加Webhook
              </Button>
            </CardHeader>
            <CardContent>
              <ul className="space-y-4">
                {webhooks.map((item) => (
                  <li key={item.id} className="flex items-center justify-between py-2 border-b last:border-b-0">
                    <div className="flex items-center gap-3 flex-1">
                      <MessageCircle className="w-5 h-5 text-green-500" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{item.name}</span>
                          <Badge variant={item.enabled ? 'default' : 'secondary'}>
                            {item.enabled ? '启用' : '禁用'}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground truncate max-w-xs">{item.url}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="sm" onClick={() => testWebhook(item)}>
                        测试
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => showWebhookModal(item)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => {
                          setWebhookToDelete(item);
                          setDeleteConfirmOpen(true);
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </li>
                ))}
                {webhooks.length === 0 && (
                  <p className="text-center text-muted-foreground py-4">暂无Webhook设置</p>
                )}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Webhook设置模态框 */}
      <Dialog open={webhookModalVisible} onOpenChange={setWebhookModalVisible}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingWebhook ? '编辑Webhook' : '添加Webhook'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleWebhookSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="webhook-name">Webhook名称</Label>
              <Input
                id="webhook-name"
                value={webhookForm.name}
                onChange={(e) => setWebhookForm({ ...webhookForm, name: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="webhook-url">Webhook URL</Label>
              <Input
                id="webhook-url"
                type="url"
                placeholder="https://example.com/webhook"
                value={webhookForm.url}
                onChange={(e) => setWebhookForm({ ...webhookForm, url: e.target.value })}
                required
              />
            </div>

            <div className="space-y-2">
              <Label>触发事件</Label>
              <Select
                value={webhookForm.events[0] || ''}
                onValueChange={(value) => {
                  if (webhookForm.events.includes(value)) {
                    setWebhookForm({ ...webhookForm, events: webhookForm.events.filter(e => e !== value) });
                  } else {
                    setWebhookForm({ ...webhookForm, events: [...webhookForm.events, value] });
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择触发事件" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="health_record_created">健康记录创建</SelectItem>
                  <SelectItem value="ai_analysis_completed">AI分析完成</SelectItem>
                  <SelectItem value="abnormal_data_detected">异常数据检测</SelectItem>
                  <SelectItem value="reminder_triggered">提醒触发</SelectItem>
                  <SelectItem value="share_invite_created">共享邀请创建</SelectItem>
                  <SelectItem value="share_invite_accepted">共享邀请接受</SelectItem>
                </SelectContent>
              </Select>
              {webhookForm.events.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {webhookForm.events.map((event) => (
                    <Badge
                      key={event}
                      variant="secondary"
                      className="cursor-pointer"
                      onClick={() => setWebhookForm({ ...webhookForm, events: webhookForm.events.filter(e => e !== event) })}
                    >
                      {event === 'health_record_created' && '健康记录创建'}
                      {event === 'ai_analysis_completed' && 'AI分析完成'}
                      {event === 'abnormal_data_detected' && '异常数据检测'}
                      {event === 'reminder_triggered' && '提醒触发'}
                      {event === 'share_invite_created' && '共享邀请创建'}
                      {event === 'share_invite_accepted' && '共享邀请接受'}
                      <span className="ml-1">×</span>
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="webhook-enabled">启用状态</Label>
              <Switch
                id="webhook-enabled"
                checked={webhookForm.enabled}
                onCheckedChange={(checked) => setWebhookForm({ ...webhookForm, enabled: checked })}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setWebhookModalVisible(false)}>
                取消
              </Button>
              <Button type="submit">
                {editingWebhook ? '更新' : '添加'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 删除确认对话框 */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <p className="py-4">确定要删除这个Webhook吗？</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleWebhookDelete}>
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SettingsPage;