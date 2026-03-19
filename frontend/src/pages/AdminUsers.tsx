// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Search, ChevronLeft, ChevronRight, X, AlertCircle } from 'lucide-react';
import dayjs from 'dayjs';
import { adminUserAPI } from '../utils/api';

const genderLabelMap = {
  male: '男',
  female: '女',
  other: '其他'
};

const mealTypeLabelMap = {
  breakfast: '早餐',
  lunch: '午餐',
  dinner: '晚餐',
  snack: '加餐'
};

const analysisTypeLabelMap = {
  daily: '每日',
  weekly: '每周',
  monthly: '每月',
  custom: '自定义'
};

// Toast 通知组件
const Toast = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColor = type === 'success' ? 'bg-green-500' : type === 'error' ? 'bg-red-500' : 'bg-blue-500';

  return (
    <div className={`fixed top-4 right-4 z-[100] ${bgColor} text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 animate-in fade-in slide-in-from-right`}>
      {type === 'error' && <AlertCircle className="h-4 w-4" />}
      <span>{message}</span>
      <button onClick={onClose} className="ml-2 hover:opacity-70">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

const AdminUsers = () => {
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [keyword, setKeyword] = useState('');
  const [pagination, setPagination] = useState({ current: 1, pageSize: 10, total: 0 });
  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [activeTab, setActiveTab] = useState('health');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });

  const [healthLoading, setHealthLoading] = useState(false);
  const [sleepLoading, setSleepLoading] = useState(false);
  const [mealLoading, setMealLoading] = useState(false);
  const [biochemicalLoading, setBiochemicalLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [banModalOpen, setBanModalOpen] = useState(false);
  const [banReason, setBanReason] = useState('');
  const [banTarget, setBanTarget] = useState(null);
  const [banSubmitting, setBanSubmitting] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiModalRecord, setAiModalRecord] = useState(null);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  // Toast 状态
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
  };

  const [healthData, setHealthData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [sleepData, setSleepData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [mealData, setMealData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [biochemicalData, setBiochemicalData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });
  const [aiData, setAiData] = useState({ records: [], pagination: { total: 0, page: 1, limit: 10 } });

  const formatDate = (value) => {
    if (!value) return '-';
    return dayjs(value).format('YYYY-MM-DD');
  };

  const formatDateTime = (value) => {
    if (!value) return '-';
    return dayjs(value).format('YYYY-MM-DD HH:mm');
  };

  const buildRangeParams = (range) => {
    if (!range.start || !range.end) return {};
    return {
      start_date: range.start,
      end_date: range.end
    };
  };

  const formatSummaryFromJson = (jsonStr) => {
    if (!jsonStr || typeof jsonStr !== 'string') return '-';
    try {
      const obj = JSON.parse(jsonStr);
      const total = obj['总记录数'] || {};
      const parts = [];
      if (total) {
        const h = total['健康记录'] ?? 0;
        const s = total['睡眠记录'] ?? 0;
        const m = total['饮食记录'] ?? 0;
        const b = total['生化检查'] ?? 0;
        parts.push(`总记录数：健康${h}、睡眠${s}、饮食${m}、生化${b}`);
      }
      const weight = obj['体重统计'];
      if (weight) {
        parts.push(`体重：平均${weight['平均值'] || '-'}，最高${weight['最高值'] || '-'}，最低${weight['最低值'] || '-'}`);
      }
      const bp = obj['血压统计'];
      if (bp) {
        parts.push(`血压：收缩压${bp['平均收缩压'] || '-'}，舒张压${bp['平均舒张压'] || '-'}`);
      }
      return parts.length ? parts.join('。') + '。' : '-';
    } catch (_) {
      return '-';
    }
  };

  const formatSuggestionsShort = (text) => {
    if (!text) return '-';
    const cleaned = String(text)
      .split('\n')
      .map(line => line.replace(/^\s*[-*•]\s+/, '').replace(/^\s*\d+[.)]\s+/, ''))
      .join('\n');
    const items = cleaned
      .split(/(?<=[。！？])\s+/)
      .map(s => s.trim())
      .filter(s => s.length >= 6)
      .slice(0, 2);
    return items.length ? items.join('；') : cleaned.slice(0, 60);
  };

  const stripCodeFences = (text = '') => {
    return String(text)
      .replace(/```json[\s\S]*?```/g, (m) => m.replace(/```json|```/g, ''))
      .replace(/```[\s\S]*?```/g, (m) => m.replace(/```/g, ''));
  };

  const tryParseJSON = (text) => {
    const strip = stripCodeFences(text);
    try { return JSON.parse(strip); } catch(_) {}
    const first = strip.indexOf('{');
    const last = strip.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try { return JSON.parse(strip.slice(first, last + 1)); } catch(_) {}
    }
    return null;
  };

  const buildAiDetail = (record = {}) => {
    const parsed = tryParseJSON(record.ai_suggestions || '');
    const detail = {
      summary: formatSummaryFromJson(record.data_summary),
      suggestions: [],
      risks: [],
      preventiveMeasures: []
    };
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.summary === 'string') detail.summary = parsed.summary;
      if (Array.isArray(parsed.suggestions)) detail.suggestions = parsed.suggestions.filter(Boolean);
      if (Array.isArray(parsed.risks)) detail.risks = parsed.risks.filter(Boolean);
      const pm = parsed.preventiveMeasures || parsed.preventive_measures;
      if (Array.isArray(pm)) detail.preventiveMeasures = pm.filter(Boolean);
    }
    if (detail.suggestions.length === 0 && record.ai_suggestions) {
      const cleaned = stripCodeFences(record.ai_suggestions)
        .split('\n')
        .map(line => line.replace(/^\s*[-*•]\s+/, '').replace(/^\s*\d+[.)]\s+/, ''))
        .join('\n');
      detail.suggestions = cleaned
        .split(/(?<=[。！？])\s+/)
        .map(s => s.trim())
        .filter(s => s.length >= 8)
        .slice(0, 8);
    }
    return detail;
  };

  const openAiModal = (record) => {
    setAiModalRecord(record);
    setAiModalOpen(true);
  };

  const loadUsers = async (page = 1, pageSize = pagination.pageSize, kw = keyword) => {
    setLoading(true);
    try {
      const res = await adminUserAPI.getUsers({
        page,
        limit: pageSize,
        keyword: kw || undefined
      });
      setUsers(Array.isArray(res?.users) ? res.users : []);
      setPagination({
        current: res?.pagination?.page || page,
        pageSize: res?.pagination?.limit || pageSize,
        total: res?.pagination?.total || 0
      });
    } catch (e) {
      showToast('加载用户失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers(1, pagination.pageSize);
  }, []);

  const openDataModal = (user) => {
    setSelectedUser(user);
    setActiveTab('health');
    setDateRange({ start: '', end: '' });
    setDataModalOpen(true);
  };

  const openBanModal = (user) => {
    setBanTarget(user);
    setBanReason('');
    setBanModalOpen(true);
  };

  const submitBan = async () => {
    if (!banTarget?.id) return;
    if (!banReason.trim()) {
      showToast('请输入封禁理由', 'error');
      return;
    }
    setBanSubmitting(true);
    try {
      await adminUserAPI.banUser(banTarget.id, { reason: banReason.trim() });
      showToast('已封禁', 'success');
      setBanModalOpen(false);
      setBanTarget(null);
      setBanReason('');
      loadUsers(pagination.current, pagination.pageSize, keyword);
    } catch (e) {
      showToast('封禁失败', 'error');
    } finally {
      setBanSubmitting(false);
    }
  };

  const submitUnban = (user) => {
    setConfirmTarget(user);
    setConfirmModalOpen(true);
  };

  const confirmUnban = async () => {
    if (!confirmTarget?.id) return;
    try {
      await adminUserAPI.unbanUser(confirmTarget.id);
      showToast('已解封', 'success');
      setConfirmModalOpen(false);
      setConfirmTarget(null);
      loadUsers(pagination.current, pagination.pageSize, keyword);
    } catch (e) {
      showToast('解封失败', 'error');
    }
  };

  const loadHealthRecords = async (page = 1, limit = healthData.pagination.limit, range = dateRange) => {
    if (!selectedUser?.id) return;
    setHealthLoading(true);
    try {
      const res = await adminUserAPI.getUserHealthRecords(selectedUser.id, {
        page,
        limit,
        ...buildRangeParams(range)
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

  const loadSleepRecords = async (page = 1, limit = sleepData.pagination.limit, range = dateRange) => {
    if (!selectedUser?.id) return;
    setSleepLoading(true);
    try {
      const res = await adminUserAPI.getUserSleepRecords(selectedUser.id, {
        page,
        limit,
        ...buildRangeParams(range)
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

  const loadMealRecords = async (page = 1, limit = mealData.pagination.limit, range = dateRange) => {
    if (!selectedUser?.id) return;
    setMealLoading(true);
    try {
      const res = await adminUserAPI.getUserMealRecords(selectedUser.id, {
        page,
        limit,
        ...buildRangeParams(range)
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

  const loadBiochemicalTests = async (page = 1, limit = biochemicalData.pagination.limit, range = dateRange) => {
    if (!selectedUser?.id) return;
    setBiochemicalLoading(true);
    try {
      const res = await adminUserAPI.getUserBiochemicalTests(selectedUser.id, {
        page,
        limit,
        ...buildRangeParams(range)
      });
      setBiochemicalData({
        records: Array.isArray(res?.records) ? res.records : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      showToast('获取生化检查失败', 'error');
    } finally {
      setBiochemicalLoading(false);
    }
  };

  const loadAiAnalyses = async (page = 1, limit = aiData.pagination.limit, range = dateRange) => {
    if (!selectedUser?.id) return;
    setAiLoading(true);
    try {
      const res = await adminUserAPI.getUserAiAnalyses(selectedUser.id, {
        page,
        limit,
        ...buildRangeParams(range)
      });
      setAiData({
        records: Array.isArray(res?.analyses) ? res.analyses : [],
        pagination: res?.pagination || { total: 0, page, limit }
      });
    } catch (e) {
      showToast('获取AI分析失败', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (!dataModalOpen || !selectedUser?.id) return;
    if (activeTab === 'health') loadHealthRecords(1, healthData.pagination.limit, dateRange);
    if (activeTab === 'sleep') loadSleepRecords(1, sleepData.pagination.limit, dateRange);
    if (activeTab === 'meal') loadMealRecords(1, mealData.pagination.limit, dateRange);
    if (activeTab === 'biochemical') loadBiochemicalTests(1, biochemicalData.pagination.limit, dateRange);
    if (activeTab === 'ai') loadAiAnalyses(1, aiData.pagination.limit, dateRange);
  }, [dataModalOpen, selectedUser, activeTab, dateRange]);

  // 分页组件
  const Pagination = ({ current, pageSize, total, onChange }) => {
    const totalPages = Math.ceil(total / pageSize);
    const start = (current - 1) * pageSize + 1;
    const end = Math.min(current * pageSize, total);

    return (
      <div className="flex items-center justify-between px-2 py-4">
        <div className="text-sm text-muted-foreground">
          显示 {start}-{end} 条，共 {total} 条
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onChange(current - 1, pageSize)}
            disabled={current <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
            上一页
          </Button>
          <span className="text-sm">
            第 {current} / {totalPages || 1} 页
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onChange(current + 1, pageSize)}
            disabled={current >= totalPages}
          >
            下一页
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  };

  // 渲染表格
  const renderTable = (columns, data, loading, pagination, onPageChange) => {
    return (
      <div className="w-full">
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((col, index) => (
                  <TableHead key={index} className="whitespace-nowrap">
                    {col.title}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="text-center py-8">
                    <div className="flex items-center justify-center">
                      <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                      <span className="ml-2">加载中...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : data.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="text-center py-8 text-muted-foreground">
                    暂无数据
                  </TableCell>
                </TableRow>
              ) : (
                data.map((record, rowIndex) => (
                  <TableRow key={record.id || rowIndex}>
                    {columns.map((col, colIndex) => (
                      <TableCell key={colIndex} className="whitespace-nowrap">
                        {col.render
                          ? col.render(record[col.dataIndex], record, rowIndex)
                          : record[col.dataIndex] ?? '-'}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        {pagination && (
          <Pagination
            current={pagination.page}
            pageSize={pagination.limit}
            total={pagination.total}
            onChange={onPageChange}
          />
        )}
      </div>
    );
  };

  const userColumns = [
    { title: 'ID', dataIndex: 'id' },
    { title: '用户名', dataIndex: 'username', render: (value) => value || '-' },
    { title: '姓名', dataIndex: 'name', render: (value) => value || '-' },
    { title: '邮箱', dataIndex: 'email', render: (value) => value || '-' },
    { title: '手机号', dataIndex: 'phone', render: (value) => value || '-' },
    { title: '性别', dataIndex: 'gender', render: (value) => genderLabelMap[value] || value || '-' },
    {
      title: '角色',
      dataIndex: 'is_admin',
      render: (value) => value ? <Badge variant="destructive">管理员</Badge> : <Badge variant="secondary">普通用户</Badge>
    },
    {
      title: '状态',
      dataIndex: 'is_banned',
      render: (value) => value ? <Badge variant="destructive">已封禁</Badge> : <Badge variant="success">正常</Badge>
    },
    { title: '封禁原因', dataIndex: 'banned_reason', render: (value) => value || '-' },
    { title: '注册时间', dataIndex: 'created_at', render: formatDateTime },
    {
      title: '操作',
      dataIndex: 'action',
      render: (_, record) => (
        <div className="flex gap-2">
          <Button variant="link" size="sm" onClick={() => openDataModal(record)}>
            查看数据
          </Button>
          {record.is_banned ? (
            <Button variant="link" size="sm" onClick={() => submitUnban(record)}>
              解封
            </Button>
          ) : (
            <Button variant="link" size="sm" className="text-destructive" onClick={() => openBanModal(record)}>
              封禁
            </Button>
          )}
        </div>
      )
    }
  ];

  const healthColumns = [
    { title: '日期', dataIndex: 'record_date', render: formatDate },
    { title: '体重', dataIndex: 'weight', render: (v) => v ?? '-' },
    { title: '身高', dataIndex: 'height', render: (v) => v ?? '-' },
    { title: '腰围', dataIndex: 'waist_circumference', render: (v) => v ?? '-' },
    { title: '臀围', dataIndex: 'hip_circumference', render: (v) => v ?? '-' },
    { title: '体脂率', dataIndex: 'body_fat_percentage', render: (v) => v ?? '-' },
    { title: '收缩压', dataIndex: 'blood_pressure_systolic', render: (v) => v ?? '-' },
    { title: '舒张压', dataIndex: 'blood_pressure_diastolic', render: (v) => v ?? '-' },
    { title: '心率', dataIndex: 'heart_rate', render: (v) => v ?? '-' },
    { title: '体温', dataIndex: 'body_temperature', render: (v) => v ?? '-' },
    { title: '血糖', dataIndex: 'blood_sugar', render: (v) => v ?? '-' },
    { title: '备注', dataIndex: 'notes', render: (v) => v || '-' },
  ];

  const sleepColumns = [
    { title: '日期', dataIndex: 'sleep_date', render: formatDate },
    { title: '就寝', dataIndex: 'bedtime', render: (v) => v || '-' },
    { title: '起床', dataIndex: 'wake_time', render: (v) => v || '-' },
    { title: '时长', dataIndex: 'sleep_duration', render: (v) => v ?? '-' },
    { title: '质量', dataIndex: 'sleep_quality', render: (v) => v ?? '-' },
    { title: '深度睡眠', dataIndex: 'deep_sleep', render: (v) => v ?? '-' },
    { title: '浅睡眠', dataIndex: 'light_sleep', render: (v) => v ?? '-' },
    { title: '备注', dataIndex: 'notes', render: (v) => v || '-' },
  ];

  const mealColumns = [
    { title: '日期', dataIndex: 'meal_date', render: formatDate },
    { title: '类型', dataIndex: 'meal_type', render: (value) => mealTypeLabelMap[value] || value || '-' },
    { title: '食物描述', dataIndex: 'food_description', render: (v) => v || '-' },
    { title: '卡路里', dataIndex: 'calories', render: (v) => v ?? '-' },
    { title: '蛋白质', dataIndex: 'protein', render: (v) => v ?? '-' },
    { title: '碳水', dataIndex: 'carbohydrates', render: (v) => v ?? '-' },
    { title: '脂肪', dataIndex: 'fat', render: (v) => v ?? '-' },
    { title: '备注', dataIndex: 'notes', render: (v) => v || '-' },
  ];

  const biochemicalColumns = [
    { title: '日期', dataIndex: 'test_date', render: formatDate },
    { title: '检查类型', dataIndex: 'test_type', render: (v) => v || '-' },
    { title: '项目', dataIndex: 'test_name', render: (v) => v || '-' },
    { title: '结果', dataIndex: 'test_value', render: (v) => v ?? '-' },
    { title: '单位', dataIndex: 'test_unit', render: (v) => v || '-' },
    { title: '参考范围', dataIndex: 'reference_range', render: (v) => v || '-' },
    { title: '备注', dataIndex: 'notes', render: (v) => v || '-' },
  ];

  const aiColumns = [
    { title: '日期', dataIndex: 'analysis_date', render: formatDate },
    { title: '类型', dataIndex: 'analysis_type', render: (value) => analysisTypeLabelMap[value] || value || '-' },
    { title: '摘要', dataIndex: 'data_summary', render: (v) => (
      <div className="max-w-xs truncate text-sm text-muted-foreground">
        {formatSummaryFromJson(v)}
      </div>
    ) },
    { title: '建议', dataIndex: 'ai_suggestions', render: (_, record) => (
      <Button variant="link" size="sm" onClick={() => openAiModal(record)}>查看详情</Button>
    ) },
  ];

  return (
    <>
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <Card>
        <CardHeader>
          <CardTitle>用户管理</CardTitle>
          <CardDescription>查看注册用户信息与数据记录</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 搜索区域 */}
          <div className="flex gap-2">
            <Input
              placeholder="搜索用户名/姓名/邮箱/手机号"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadUsers(1, pagination.pageSize, keyword)}
              className="w-80"
            />
            <Button onClick={() => loadUsers(1, pagination.pageSize, keyword)}>
              <Search className="h-4 w-4 mr-2" />
              搜索
            </Button>
          </div>

          {/* 用户表格 */}
          <div className="w-full overflow-auto">
            {renderTable(userColumns, users, loading, pagination, (page, pageSize) => loadUsers(page, pageSize, keyword))}
          </div>
        </CardContent>
      </Card>

      {/* 数据查看弹窗 */}
      <Dialog open={dataModalOpen} onOpenChange={(open) => {
        setDataModalOpen(open);
        if (!open) setSelectedUser(null);
      }}>
        <DialogContent className="max-w-[95vw] max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>{selectedUser?.name || selectedUser?.username || '用户'}的数据</DialogTitle>
          </DialogHeader>

          {/* 日期筛选 */}
          <div className="flex items-center gap-4 mb-4">
            <Label>筛选日期</Label>
            <Input
              type="date"
              value={dateRange.start}
              onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
              className="w-40"
            />
            <span>至</span>
            <Input
              type="date"
              value={dateRange.end}
              onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
              className="w-40"
            />
            <Button variant="outline" size="sm" onClick={() => setDateRange({ start: '', end: '' })}>
              清空
            </Button>
          </div>

          {/* 标签页 */}
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList>
              <TabsTrigger value="health">健康记录</TabsTrigger>
              <TabsTrigger value="sleep">睡眠记录</TabsTrigger>
              <TabsTrigger value="meal">饮食记录</TabsTrigger>
              <TabsTrigger value="biochemical">生化检查</TabsTrigger>
              <TabsTrigger value="ai">AI分析</TabsTrigger>
            </TabsList>

            <TabsContent value="health">
              {renderTable(healthColumns, healthData.records, healthLoading, healthData.pagination, (page, limit) => loadHealthRecords(page, limit, dateRange))}
            </TabsContent>

            <TabsContent value="sleep">
              {renderTable(sleepColumns, sleepData.records, sleepLoading, sleepData.pagination, (page, limit) => loadSleepRecords(page, limit, dateRange))}
            </TabsContent>

            <TabsContent value="meal">
              {renderTable(mealColumns, mealData.records, mealLoading, mealData.pagination, (page, limit) => loadMealRecords(page, limit, dateRange))}
            </TabsContent>

            <TabsContent value="biochemical">
              {renderTable(biochemicalColumns, biochemicalData.records, biochemicalLoading, biochemicalData.pagination, (page, limit) => loadBiochemicalTests(page, limit, dateRange))}
            </TabsContent>

            <TabsContent value="ai">
              {renderTable(aiColumns, aiData.records, aiLoading, aiData.pagination, (page, limit) => loadAiAnalyses(page, limit, dateRange))}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {/* 封禁弹窗 */}
      <Dialog open={banModalOpen} onOpenChange={(open) => {
        setBanModalOpen(open);
        if (!open) {
          setBanReason('');
          setBanTarget(null);
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>封禁 {banTarget?.name || banTarget?.username || '用户'}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Label htmlFor="banReason">封禁理由</Label>
            <Textarea
              id="banReason"
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              placeholder="请输入封禁理由"
              rows={4}
              className="mt-2"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setBanModalOpen(false);
              setBanReason('');
              setBanTarget(null);
            }}>
              取消
            </Button>
            <Button variant="destructive" onClick={submitBan} disabled={banSubmitting}>
              {banSubmitting ? '处理中...' : '确认封禁'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 解封确认弹窗 */}
      <Dialog open={confirmModalOpen} onOpenChange={(open) => {
        setConfirmModalOpen(open);
        if (!open) setConfirmTarget(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认解封</DialogTitle>
            <DialogDescription>
              确认解封 {confirmTarget?.name || confirmTarget?.username || '该用户'} 吗？
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setConfirmModalOpen(false);
              setConfirmTarget(null);
            }}>
              取消
            </Button>
            <Button onClick={confirmUnban}>
              解封
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AI建议详情弹窗 */}
      <Dialog open={aiModalOpen} onOpenChange={(open) => {
        setAiModalOpen(open);
        if (!open) setAiModalRecord(null);
      }}>
        <DialogContent className="max-w-[90vw] max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>AI建议详情</DialogTitle>
          </DialogHeader>
          {aiModalRecord ? (() => {
            const d = buildAiDetail(aiModalRecord);
            return (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">摘要</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">{d.summary || '暂无摘要'}</p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">建议</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {d.suggestions.length ? (
                      <div className="space-y-2">
                        {d.suggestions.map((s, i) => (
                          <p key={i} className="text-sm">{s}</p>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">暂无建议</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">风险提示</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {d.risks.length ? (
                      <div className="space-y-2">
                        {d.risks.map((s, i) => (
                          <p key={i} className="text-sm text-destructive">{s}</p>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">暂无风险提示</p>
                    )}
                  </CardContent>
                </Card>

                {d.preventiveMeasures.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">预防措施</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {d.preventiveMeasures.map((s, i) => (
                          <p key={i} className="text-sm">{s}</p>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            );
          })() : null}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AdminUsers;