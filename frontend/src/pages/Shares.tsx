// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Users, UserPlus, Plus, Check, X, Trash2, LogOut, Eye, UserX, AlertCircle, CheckCircle, Info, XCircle } from 'lucide-react';
import dayjs from 'dayjs';
import { shareAPI } from '../utils/api';

const roleLabelMap = {
  owner: '创建者',
  admin: '管理员',
  member: '成员',
  viewer: '只读成员'
};

const mealTypeLabelMap = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐'
};

const sleepQualityLabelMap = {
  excellent: '优秀',
  good: '良好',
  fair: '一般',
  poor: '较差'
};

const formatDate = (value) => {
  if (!value) return '-';
  return dayjs(value).format('YYYY-MM-DD');
};

const formatTime = (value) => {
  if (!value) return '-';
  if (typeof value === 'string') {
    return value.length >= 5 ? value.slice(0, 5) : value;
  }
  return dayjs(value).format('HH:mm');
};

// Toast 组件
const Toast = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const icons = {
    success: <CheckCircle className="h-4 w-4" />,
    error: <XCircle className="h-4 w-4" />,
    info: <Info className="h-4 w-4" />
  };

  const variants = {
    success: 'bg-green-50 border-green-500 text-green-700',
    error: 'bg-red-50 border-red-500 text-red-700',
    info: 'bg-blue-50 border-blue-500 text-blue-700'
  };

  return (
    <div className={`fixed top-4 right-4 z-[100] flex items-center gap-2 px-4 py-3 rounded-lg border shadow-lg ${variants[type] || variants.info}`}>
      {icons[type] || icons.info}
      <span>{message}</span>
    </div>
  );
};

const Shares = () => {
  const [loading, setLoading] = useState(false);
  const [groups, setGroups] = useState([]);
  const [invites, setInvites] = useState([]);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [membersModalOpen, setMembersModalOpen] = useState(false);
  const [membersLoading, setMembersLoading] = useState(false);
  const [members, setMembers] = useState([]);
  const [membersGroup, setMembersGroup] = useState(null);
  const [selectedGroupId, setSelectedGroupId] = useState(null);
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [dataMember, setDataMember] = useState(null);
  const [dataGroup, setDataGroup] = useState(null);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [healthLoading, setHealthLoading] = useState(false);
  const [sleepLoading, setSleepLoading] = useState(false);
  const [mealLoading, setMealLoading] = useState(false);
  const [biochemicalLoading, setBiochemicalLoading] = useState(false);
  const [healthData, setHealthData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [sleepData, setSleepData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [mealData, setMealData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [biochemicalData, setBiochemicalData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  
  // 表单状态
  const [groupFormName, setGroupFormName] = useState('');
  const [inviteForm, setInviteForm] = useState({ groupId: '', inviteeAccount: '', role: 'member' });
  
  // Toast 状态
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
  };

  const loadGroups = async () => {
    try {
      const res = await shareAPI.getGroups();
      setGroups(Array.isArray(res?.groups) ? res.groups : []);
    } catch (e) {
      showToast('获取共享组失败', 'error');
    }
  };

  const loadInvites = async () => {
    try {
      const res = await shareAPI.getInvites();
      setInvites(Array.isArray(res?.invites) ? res.invites : []);
    } catch (e) {
      showToast('获取邀请失败', 'error');
    }
  };

  useEffect(() => {
    loadGroups();
    loadInvites();
  }, []);

  const createGroup = async (e) => {
    e.preventDefault();
    if (!groupFormName.trim()) {
      showToast('请输入共享组名称', 'error');
      return;
    }
    setLoading(true);
    try {
      await shareAPI.createGroup({ name: groupFormName });
      setGroupFormName('');
      showToast('共享组已创建', 'success');
      await loadGroups();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      showToast(backendMsg || '创建共享组失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const openInviteModal = (groupId) => {
    setSelectedGroupId(groupId || null);
    setInviteForm({ groupId: groupId || '', inviteeAccount: '', role: 'member' });
    setInviteModalOpen(true);
  };

  const openMembersModal = async (group) => {
    if (!group?.id) return;
    setMembersGroup(group);
    setMembersModalOpen(true);
    setMembersLoading(true);
    try {
      const res = await shareAPI.getMembers(group.id);
      setMembers(Array.isArray(res?.members) ? res.members : []);
    } catch (e) {
      showToast('获取成员失败', 'error');
    } finally {
      setMembersLoading(false);
    }
  };

  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    const groupId = inviteForm.groupId || selectedGroupId;
    if (!groupId) {
      showToast('请选择共享组', 'error');
      return;
    }
    if (!inviteForm.inviteeAccount.trim()) {
      showToast('请输入邀请账号', 'error');
      return;
    }
    setLoading(true);
    try {
      await shareAPI.createInvite(groupId, {
        invitee_account: inviteForm.inviteeAccount,
        role: inviteForm.role
      });
      setInviteModalOpen(false);
      showToast('邀请已发送', 'success');
      await loadInvites();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      showToast(backendMsg || '发送邀请失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const acceptInvite = async (inviteId) => {
    setLoading(true);
    try {
      await shareAPI.acceptInvite(inviteId);
      showToast('已接受邀请', 'success');
      await Promise.all([loadInvites(), loadGroups()]);
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      showToast(backendMsg || '接受邀请失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const declineInvite = async (inviteId) => {
    setLoading(true);
    try {
      await shareAPI.declineInvite(inviteId);
      showToast('已拒绝邀请', 'success');
      await loadInvites();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      showToast(backendMsg || '拒绝邀请失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const deleteGroup = async (groupId) => {
    setLoading(true);
    try {
      await shareAPI.deleteGroup(groupId);
      showToast('共享组已解散', 'success');
      await loadGroups();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      showToast(backendMsg || '解散共享组失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const leaveGroup = async (groupId) => {
    setLoading(true);
    try {
      await shareAPI.leaveGroup(groupId);
      showToast('已退出共享组', 'success');
      await loadGroups();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      showToast(backendMsg || '退出共享组失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const removeMember = async (groupId, memberId) => {
    setLoading(true);
    try {
      await shareAPI.removeMember(groupId, memberId);
      showToast('成员已移出', 'success');
      await openMembersModal(membersGroup);
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      showToast(backendMsg || '移出成员失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadHealthRecords = async (groupId, memberId, page = 1, limit = 10, range = null) => {
    const targetGroupId = groupId || dataGroup?.id;
    const targetMemberId = memberId || dataMember?.user?.id;
    if (!targetGroupId || !targetMemberId) return;
    setHealthLoading(true);
    try {
      const startDate = range?.start || dateRange?.start;
      const endDate = range?.end || dateRange?.end;
      const res = await shareAPI.getMemberHealthRecords(targetGroupId, targetMemberId, {
        page,
        limit,
        ...(startDate && endDate
          ? {
              start_date: dayjs(startDate).format('YYYY-MM-DD'),
              end_date: dayjs(endDate).format('YYYY-MM-DD')
            }
          : {})
      });
      setHealthData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      showToast('获取健康记录失败', 'error');
    } finally {
      setHealthLoading(false);
    }
  };

  const loadSleepRecords = async (groupId, memberId, page = 1, limit = 10, range = null) => {
    const targetGroupId = groupId || dataGroup?.id;
    const targetMemberId = memberId || dataMember?.user?.id;
    if (!targetGroupId || !targetMemberId) return;
    setSleepLoading(true);
    try {
      const startDate = range?.start || dateRange?.start;
      const endDate = range?.end || dateRange?.end;
      const res = await shareAPI.getMemberSleepRecords(targetGroupId, targetMemberId, {
        page,
        limit,
        ...(startDate && endDate
          ? {
              start_date: dayjs(startDate).format('YYYY-MM-DD'),
              end_date: dayjs(endDate).format('YYYY-MM-DD')
            }
          : {})
      });
      setSleepData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      showToast('获取睡眠记录失败', 'error');
    } finally {
      setSleepLoading(false);
    }
  };

  const loadMealRecords = async (groupId, memberId, page = 1, limit = 10, range = null) => {
    const targetGroupId = groupId || dataGroup?.id;
    const targetMemberId = memberId || dataMember?.user?.id;
    if (!targetGroupId || !targetMemberId) return;
    setMealLoading(true);
    try {
      const startDate = range?.start || dateRange?.start;
      const endDate = range?.end || dateRange?.end;
      const res = await shareAPI.getMemberMealRecords(targetGroupId, targetMemberId, {
        page,
        limit,
        ...(startDate && endDate
          ? {
              start_date: dayjs(startDate).format('YYYY-MM-DD'),
              end_date: dayjs(endDate).format('YYYY-MM-DD')
            }
          : {})
      });
      setMealData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      showToast('获取饮食记录失败', 'error');
    } finally {
      setMealLoading(false);
    }
  };

  const loadBiochemicalTests = async (groupId, memberId, page = 1, limit = 10, range = null) => {
    const targetGroupId = groupId || dataGroup?.id;
    const targetMemberId = memberId || dataMember?.user?.id;
    if (!targetGroupId || !targetMemberId) return;
    setBiochemicalLoading(true);
    try {
      const startDate = range?.start || dateRange?.start;
      const endDate = range?.end || dateRange?.end;
      const res = await shareAPI.getMemberBiochemicalTests(targetGroupId, targetMemberId, {
        page,
        limit,
        ...(startDate && endDate
          ? {
              start_date: dayjs(startDate).format('YYYY-MM-DD'),
              end_date: dayjs(endDate).format('YYYY-MM-DD')
            }
          : {})
      });
      setBiochemicalData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      showToast('获取生化记录失败', 'error');
    } finally {
      setBiochemicalLoading(false);
    }
  };

  const openDataModal = async (member, group) => {
    setDataMember(member);
    setDataGroup(group);
    setDataModalOpen(true);
    await Promise.all([
      loadHealthRecords(group?.id, member?.user?.id, 1, healthData.pagination.limit, dateRange),
      loadSleepRecords(group?.id, member?.user?.id, 1, sleepData.pagination.limit, dateRange),
      loadMealRecords(group?.id, member?.user?.id, 1, mealData.pagination.limit, dateRange),
      loadBiochemicalTests(group?.id, member?.user?.id, 1, biochemicalData.pagination.limit, dateRange)
    ]);
  };

  useEffect(() => {
    if (!dataModalOpen || !dataGroup?.id || !dataMember?.user?.id) return;
    Promise.all([
      loadHealthRecords(dataGroup.id, dataMember.user.id, 1, healthData.pagination.limit, dateRange),
      loadSleepRecords(dataGroup.id, dataMember.user.id, 1, sleepData.pagination.limit, dateRange),
      loadMealRecords(dataGroup.id, dataMember.user.id, 1, mealData.pagination.limit, dateRange),
      loadBiochemicalTests(dataGroup.id, dataMember.user.id, 1, biochemicalData.pagination.limit, dateRange)
    ]);
  }, [dataModalOpen, dataGroup, dataMember, dateRange]);

  // 确认对话框状态
  const [confirmDialog, setConfirmDialog] = useState({ open: false, title: '', description: '', onConfirm: null });

  const showConfirmDialog = (title, description, onConfirm) => {
    setConfirmDialog({ open: true, title, description, onConfirm });
  };

  const handleConfirm = async () => {
    if (confirmDialog.onConfirm) {
      await confirmDialog.onConfirm();
    }
    setConfirmDialog({ open: false, title: '', description: '', onConfirm: null });
  };

  // 分页组件
  const Pagination = ({ current, pageSize, total, onChange }) => {
    const totalPages = Math.ceil(total / pageSize);
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      pages.push(i);
    }
    
    return (
      <div className="flex items-center justify-end gap-2 mt-4">
        <span className="text-sm text-muted-foreground">共 {total} 条</span>
        <Button
          variant="outline"
          size="sm"
          disabled={current <= 1}
          onClick={() => onChange(current - 1, pageSize)}
        >
          上一页
        </Button>
        <span className="text-sm">{current} / {totalPages || 1}</span>
        <Button
          variant="outline"
          size="sm"
          disabled={current >= totalPages}
          onClick={() => onChange(current + 1, pageSize)}
        >
          下一页
        </Button>
      </div>
    );
  };

  return (
    <div className="p-6">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
      
      <h1 className="text-2xl font-bold flex items-center gap-2 mb-2">
        <Users className="h-6 w-6" />
        共享与邀请
      </h1>
      <p className="text-muted-foreground mb-6">创建者与管理员可邀请成员，成员与只读成员不可邀请</p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 创建共享组 */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>创建共享组</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={createGroup} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="groupName" required>共享组名称</Label>
                  <Input
                    id="groupName"
                    placeholder="例如：家人共享"
                    value={groupFormName}
                    onChange={(e) => setGroupFormName(e.target.value)}
                  />
                </div>
                <Button type="submit" disabled={loading}>
                  <Plus className="h-4 w-4 mr-2" />
                  创建共享组
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* 我的共享组 */}
          <Card>
            <CardHeader>
              <CardTitle>我的共享组</CardTitle>
            </CardHeader>
            <CardContent>
              {groups.length === 0 ? (
                <p className="text-muted-foreground text-center py-4">暂无共享组</p>
              ) : (
                <ul className="space-y-3">
                  {groups.map((item) => (
                    <li key={item.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{item.name || `共享组 #${item.id}`}</span>
                          <Badge variant="secondary">{roleLabelMap[item.role] || item.role}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          创建者：{item.owner?.name || item.owner?.email || item.owner?.phone || '未知'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => openMembersModal(item)}>
                          <Eye className="h-4 w-4 mr-1" />
                          查看成员
                        </Button>
                        {['owner', 'admin'].includes(item.role) && (
                          <Button variant="ghost" size="sm" onClick={() => openInviteModal(item.id)}>
                            <UserPlus className="h-4 w-4 mr-1" />
                            邀请成员
                          </Button>
                        )}
                        {item.role === 'owner' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => showConfirmDialog(
                              '确定解散共享组？',
                              '解散后成员将无法继续访问该共享组',
                              () => deleteGroup(item.id)
                            )}
                          >
                            <Trash2 className="h-4 w-4 mr-1" />
                            解散
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => showConfirmDialog(
                              '确定退出共享组？',
                              '退出后将无法查看该共享组的数据',
                              () => leaveGroup(item.id)
                            )}
                          >
                            <LogOut className="h-4 w-4 mr-1" />
                            退出
                          </Button>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 收到的邀请 */}
        <Card>
          <CardHeader>
            <CardTitle>收到的邀请</CardTitle>
          </CardHeader>
          <CardContent>
            {invites.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">暂无邀请</p>
            ) : (
              <ul className="space-y-3">
                {invites.map((item) => (
                  <li key={item.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{item.group?.name || `共享组 #${item.group?.id || ''}`}</span>
                        <Badge variant="outline">{roleLabelMap[item.role] || item.role}</Badge>
                      </div>
                      <div className="text-sm text-muted-foreground mt-1 space-y-1">
                        <p>邀请人：{item.inviter?.name || item.inviter?.email || item.inviter?.phone || '未知'}</p>
                        <p>过期时间：{item.expires_at ? dayjs(item.expires_at).format('YYYY-MM-DD HH:mm') : '长期有效'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="default" size="sm" onClick={() => acceptInvite(item.id)}>
                        <Check className="h-4 w-4 mr-1" />
                        接受
                      </Button>
                      <Button variant="destructive" size="sm" onClick={() => declineInvite(item.id)}>
                        <X className="h-4 w-4 mr-1" />
                        拒绝
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 邀请成员对话框 */}
      <Dialog open={inviteModalOpen} onOpenChange={setInviteModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>邀请成员</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleInviteSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label required>选择共享组</Label>
              <Select
                value={inviteForm.groupId?.toString() || ''}
                onValueChange={(value) => setInviteForm({ ...inviteForm, groupId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择共享组" />
                </SelectTrigger>
                <SelectContent>
                  {groups.map((group) => (
                    <SelectItem key={group.id} value={group.id.toString()}>
                      {group.name || `共享组 #${group.id}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="inviteeAccount" required>邀请账号</Label>
              <Input
                id="inviteeAccount"
                placeholder="邮箱 / 手机号 / 用户名"
                value={inviteForm.inviteeAccount}
                onChange={(e) => setInviteForm({ ...inviteForm, inviteeAccount: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label required>角色</Label>
              <Select
                value={inviteForm.role}
                onValueChange={(value) => setInviteForm({ ...inviteForm, role: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">管理员</SelectItem>
                  <SelectItem value="member">成员</SelectItem>
                  <SelectItem value="viewer">只读成员</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteModalOpen(false)}>
                取消
              </Button>
              <Button type="submit" disabled={loading}>
                发送邀请
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 成员列表对话框 */}
      <Dialog open={membersModalOpen} onOpenChange={setMembersModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>成员列表{membersGroup?.name ? ` - ${membersGroup.name}` : ''}</DialogTitle>
          </DialogHeader>
          {membersLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : members.length === 0 ? (
            <p className="text-muted-foreground text-center py-4">暂无成员</p>
          ) : (
            <ul className="space-y-3">
              {members.map((item, index) => (
                <li key={item.user?.id || index} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{item.user?.name || item.user?.email || item.user?.phone || '成员'}</span>
                      <Badge variant="secondary">{roleLabelMap[item.role] || item.role}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {item.user?.email || item.user?.phone || ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => openDataModal(item, membersGroup)}>
                      <Eye className="h-4 w-4 mr-1" />
                      查看数据
                    </Button>
                    {membersGroup?.role === 'owner' && item.role !== 'owner' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => showConfirmDialog(
                          '确定移出该成员？',
                          '移出后该成员将无法查看共享组数据',
                          () => removeMember(membersGroup.id, item.user?.id)
                        )}
                      >
                        <UserX className="h-4 w-4 mr-1" />
                        移出
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      {/* 数据查看对话框 */}
      <Dialog open={dataModalOpen} onOpenChange={(open) => {
        setDataModalOpen(open);
        if (!open) setDateRange({ start: '', end: '' });
      }}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{dataMember?.user?.name || dataMember?.user?.email || '成员'}的数据</DialogTitle>
          </DialogHeader>
          
          {/* 日期筛选 */}
          <div className="flex items-center gap-4 mb-4 flex-wrap">
            <span className="text-sm font-medium">筛选日期</span>
            <div className="flex items-center gap-2">
              <Input
                type="date"
                placeholder="开始日期"
                value={dateRange.start}
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                className="w-40"
              />
              <span>至</span>
              <Input
                type="date"
                placeholder="结束日期"
                value={dateRange.end}
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                className="w-40"
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => setDateRange({ start: '', end: '' })}>
              清空
            </Button>
          </div>

          <Tabs defaultValue="health">
            <TabsList className="mb-4">
              <TabsTrigger value="health">健康记录</TabsTrigger>
              <TabsTrigger value="sleep">睡眠记录</TabsTrigger>
              <TabsTrigger value="meal">饮食记录</TabsTrigger>
              <TabsTrigger value="biochemical">生化检查</TabsTrigger>
            </TabsList>

            {/* 健康记录 */}
            <TabsContent value="health">
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>日期</TableHead>
                      <TableHead>体重</TableHead>
                      <TableHead>身高</TableHead>
                      <TableHead>腰围</TableHead>
                      <TableHead>臀围</TableHead>
                      <TableHead>体脂率</TableHead>
                      <TableHead>收缩压</TableHead>
                      <TableHead>舒张压</TableHead>
                      <TableHead>心率</TableHead>
                      <TableHead>体温</TableHead>
                      <TableHead>血糖</TableHead>
                      <TableHead>备注</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {healthLoading ? (
                      <TableRow>
                        <TableCell colSpan={12} className="text-center py-8">
                          <div className="flex items-center justify-center">
                            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : healthData.records.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={12} className="text-center py-8 text-muted-foreground">
                          暂无数据
                        </TableCell>
                      </TableRow>
                    ) : (
                      healthData.records.map((record) => (
                        <TableRow key={record.id}>
                          <TableCell>{formatDate(record.record_date)}</TableCell>
                          <TableCell>{record.weight ?? '-'}</TableCell>
                          <TableCell>{record.height ?? '-'}</TableCell>
                          <TableCell>{record.waist_circumference ?? '-'}</TableCell>
                          <TableCell>{record.hip_circumference ?? '-'}</TableCell>
                          <TableCell>{record.body_fat_percentage ?? '-'}</TableCell>
                          <TableCell>{record.blood_pressure_systolic ?? '-'}</TableCell>
                          <TableCell>{record.blood_pressure_diastolic ?? '-'}</TableCell>
                          <TableCell>{record.heart_rate ?? '-'}</TableCell>
                          <TableCell>{record.body_temperature ?? '-'}</TableCell>
                          <TableCell>{record.blood_sugar ?? '-'}</TableCell>
                          <TableCell>{record.notes || '-'}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                current={healthData.pagination.page}
                pageSize={healthData.pagination.limit}
                total={healthData.pagination.total}
                onChange={(page, pageSize) => loadHealthRecords(undefined, undefined, page, pageSize, dateRange)}
              />
            </TabsContent>

            {/* 睡眠记录 */}
            <TabsContent value="sleep">
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>日期</TableHead>
                      <TableHead>就寝</TableHead>
                      <TableHead>起床</TableHead>
                      <TableHead>时长</TableHead>
                      <TableHead>质量</TableHead>
                      <TableHead>深度睡眠</TableHead>
                      <TableHead>浅睡眠</TableHead>
                      <TableHead>备注</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sleepLoading ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8">
                          <div className="flex items-center justify-center">
                            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : sleepData.records.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          暂无数据
                        </TableCell>
                      </TableRow>
                    ) : (
                      sleepData.records.map((record) => (
                        <TableRow key={record.id}>
                          <TableCell>{formatDate(record.sleep_date)}</TableCell>
                          <TableCell>{formatTime(record.bedtime)}</TableCell>
                          <TableCell>{formatTime(record.wake_time)}</TableCell>
                          <TableCell>{record.sleep_duration ?? '-'}</TableCell>
                          <TableCell>{sleepQualityLabelMap[record.sleep_quality] || record.sleep_quality || '-'}</TableCell>
                          <TableCell>{record.deep_sleep ?? '-'}</TableCell>
                          <TableCell>{record.light_sleep ?? '-'}</TableCell>
                          <TableCell>{record.notes || '-'}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                current={sleepData.pagination.page}
                pageSize={sleepData.pagination.limit}
                total={sleepData.pagination.total}
                onChange={(page, pageSize) => loadSleepRecords(undefined, undefined, page, pageSize, dateRange)}
              />
            </TabsContent>

            {/* 饮食记录 */}
            <TabsContent value="meal">
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>日期</TableHead>
                      <TableHead>类型</TableHead>
                      <TableHead>描述</TableHead>
                      <TableHead>卡路里</TableHead>
                      <TableHead>蛋白质</TableHead>
                      <TableHead>碳水</TableHead>
                      <TableHead>脂肪</TableHead>
                      <TableHead>备注</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {mealLoading ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8">
                          <div className="flex items-center justify-center">
                            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : mealData.records.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          暂无数据
                        </TableCell>
                      </TableRow>
                    ) : (
                      mealData.records.map((record) => (
                        <TableRow key={record.id}>
                          <TableCell>{formatDate(record.meal_date)}</TableCell>
                          <TableCell>{mealTypeLabelMap[record.meal_type] || record.meal_type || '-'}</TableCell>
                          <TableCell>{record.food_description || '-'}</TableCell>
                          <TableCell>{record.calories ?? '-'}</TableCell>
                          <TableCell>{record.protein ?? '-'}</TableCell>
                          <TableCell>{record.carbohydrates ?? '-'}</TableCell>
                          <TableCell>{record.fat ?? '-'}</TableCell>
                          <TableCell>{record.notes || '-'}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                current={mealData.pagination.page}
                pageSize={mealData.pagination.limit}
                total={mealData.pagination.total}
                onChange={(page, pageSize) => loadMealRecords(undefined, undefined, page, pageSize, dateRange)}
              />
            </TabsContent>

            {/* 生化检查 */}
            <TabsContent value="biochemical">
              <div className="border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>日期</TableHead>
                      <TableHead>类型</TableHead>
                      <TableHead>项目</TableHead>
                      <TableHead>结果</TableHead>
                      <TableHead>单位</TableHead>
                      <TableHead>参考范围</TableHead>
                      <TableHead>状态</TableHead>
                      <TableHead>备注</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {biochemicalLoading ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8">
                          <div className="flex items-center justify-center">
                            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : biochemicalData.records.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                          暂无数据
                        </TableCell>
                      </TableRow>
                    ) : (
                      biochemicalData.records.map((record) => (
                        <TableRow key={record.id}>
                          <TableCell>{formatDate(record.test_date)}</TableCell>
                          <TableCell>{record.test_type || '-'}</TableCell>
                          <TableCell>{record.test_name || '-'}</TableCell>
                          <TableCell>{record.test_value ?? record.result_value ?? '-'}</TableCell>
                          <TableCell>{record.test_unit ?? record.unit ?? '-'}</TableCell>
                          <TableCell>{record.reference_range || '-'}</TableCell>
                          <TableCell>
                            <Badge variant={record.is_normal === false ? 'destructive' : 'success'}>
                              {record.is_normal === false ? '异常' : '正常'}
                            </Badge>
                          </TableCell>
                          <TableCell>{record.notes || '-'}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                current={biochemicalData.pagination.page}
                pageSize={biochemicalData.pagination.limit}
                total={biochemicalData.pagination.total}
                onChange={(page, pageSize) => loadBiochemicalTests(undefined, undefined, page, pageSize, dateRange)}
              />
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* 确认对话框 */}
      <Dialog open={confirmDialog.open} onOpenChange={(open) => setConfirmDialog({ ...confirmDialog, open })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirmDialog.title}</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">{confirmDialog.description}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDialog({ ...confirmDialog, open: false })}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleConfirm}>
              确认
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Shares;