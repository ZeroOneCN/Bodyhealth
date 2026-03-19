// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { LoadingSpinner } from '@/components/common';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Moon,
  X,
  ChevronLeft,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import dayjs from 'dayjs';
import { sleepAPI } from '../utils/api';

const SleepRecords = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0,
  });
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
  });
  const [stats, setStats] = useState(null);

  // 表单状态
  const [formData, setFormData] = useState({
    sleepDate: dayjs().format('YYYY-MM-DD'),
    bedTime: '',
    wakeTime: '',
    duration: '',
    quality: '',
    deepSleep: '',
    lightSleep: '',
    notes: '',
  });

  const computeDuration = (sleepDate, bedTime, wakeTime) => {
    if (!sleepDate || !bedTime || !wakeTime) return undefined;
    const baseDate = typeof sleepDate === 'string' ? dayjs(sleepDate) : sleepDate;
    const bed = dayjs(`${baseDate.format('YYYY-MM-DD')} ${bedTime}`, 'YYYY-MM-DD HH:mm');
    let wake = dayjs(`${baseDate.format('YYYY-MM-DD')} ${wakeTime}`, 'YYYY-MM-DD HH:mm');
    if (wake.isBefore(bed)) {
      wake = wake.add(1, 'day');
    }
    const minutes = wake.diff(bed, 'minute');
    if (minutes < 0) return undefined;
    return (minutes / 60).toFixed(1);
  };

  const formatSleepMinutes = (value) => {
    if (value === null || value === undefined || value === '') return '-';
    const parsed = typeof value === 'number' ? value : Number(String(value));
    if (!Number.isFinite(parsed)) return '-';
    const minutes = Math.round(parsed);
    if (minutes <= 0) return '-';
    const hours = Math.floor(minutes / 60);
    const remain = minutes % 60;
    if (hours > 0 && remain > 0) return `${hours}小时${remain}分钟`;
    if (hours > 0) return `${hours}小时`;
    return `${remain}分钟`;
  };

  // 睡眠质量选项
  const qualityOptions = [
    { value: 'excellent', label: '优秀', variant: 'success' },
    { value: 'good', label: '良好', variant: 'default' },
    { value: 'fair', label: '一般', variant: 'warning' },
    { value: 'poor', label: '较差', variant: 'destructive' },
  ];

  // 显示提示消息
  const showMessage = (message, type = 'success') => {
    toast({
      title: '提示',
      description: message,
      variant: type === 'success' ? 'success' : 'destructive',
    });
  };

  // 加载记录列表
  const loadRecords = useCallback(async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const params = {
        page,
        limit: pageSize,
      };

      if (filters.startDate) {
        params.startDate = filters.startDate;
      }
      if (filters.endDate) {
        params.endDate = filters.endDate;
      }

      const response = await sleepAPI.getList(params);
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
      const response = await sleepAPI.getStats(30); // 最近30天
      setStats(response);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  }, []);

  useEffect(() => {
    loadRecords();
    loadStats();
  }, [loadRecords, loadStats]);

  // 处理分页变化
  const handlePageChange = (newPage) => {
    loadRecords(newPage, pagination.pageSize);
  };

  // 处理搜索
  const handleSearch = () => {
    loadRecords(1, pagination.pageSize);
  };

  // 重置搜索
  const handleReset = () => {
    setFilters({ startDate: '', endDate: '' });
  };

  // 打开新增/编辑模态框
  const openModal = (record = null) => {
    setEditingRecord(record);
    setModalVisible(true);
    if (record) {
      setFormData({
        sleepDate: record.sleepDate ? dayjs(record.sleepDate).format('YYYY-MM-DD') : '',
        bedTime: record.bedTime || '',
        wakeTime: record.wakeTime || '',
        duration: record.duration ? String(record.duration) : '',
        quality: record.quality || '',
        deepSleep: record.deepSleep ? String(record.deepSleep) : '',
        lightSleep: record.lightSleep ? String(record.lightSleep) : '',
        notes: record.notes || '',
      });
    } else {
      setFormData({
        sleepDate: dayjs().format('YYYY-MM-DD'),
        bedTime: '',
        wakeTime: '',
        duration: '',
        quality: '',
        deepSleep: '',
        lightSleep: '',
        notes: '',
      });
    }
  };

  // 关闭模态框
  const closeModal = () => {
    setModalVisible(false);
    setEditingRecord(null);
  };

  // 更新表单字段
  const updateFormField = (field, value) => {
    setFormData(prev => {
      const newData = { ...prev, [field]: value };
      
      // 自动计算睡眠时长
      if (field === 'bedTime' || field === 'wakeTime') {
        const duration = computeDuration(newData.sleepDate, newData.bedTime, newData.wakeTime);
        if (duration) {
          newData.duration = duration;
        }
      }
      
      return newData;
    });
  };

  // 保存记录
  const handleSave = async () => {
    try {
      // 验证必填字段
      if (!formData.sleepDate) {
        toast({
          title: '提示',
          description: '请选择睡眠日期！',
          variant: 'destructive',
        });
        return;
      }
      if (!formData.quality) {
        toast({
          title: '提示',
          description: '请选择睡眠质量！',
          variant: 'destructive',
        });
        return;
      }

      const deepSleepValue = formData.deepSleep !== undefined && formData.deepSleep !== null && formData.deepSleep !== ''
        ? Number(formData.deepSleep)
        : undefined;
      const lightSleepValue = formData.lightSleep !== undefined && formData.lightSleep !== null && formData.lightSleep !== ''
        ? Number(formData.lightSleep)
        : undefined;
      
      const data = {
        sleepDate: formData.sleepDate,
        bedTime: formData.bedTime || null,
        wakeTime: formData.wakeTime || null,
        duration: formData.duration ? Number(formData.duration) : undefined,
        quality: formData.quality,
        deepSleep: Number.isFinite(deepSleepValue) ? deepSleepValue : undefined,
        lightSleep: Number.isFinite(lightSleepValue) ? lightSleepValue : undefined,
      };

      if (typeof formData.notes === 'string') {
        const trimmed = formData.notes.trim();
        data.notes = trimmed.length > 0 ? trimmed : null;
      }

      // 若未填写时长但已填写时间，则自动计算
      if (!data.duration && data.bedTime && data.wakeTime) {
        const autoDuration = computeDuration(data.sleepDate, data.bedTime, data.wakeTime);
        if (autoDuration) data.duration = autoDuration;
      }

      if (editingRecord) {
        await sleepAPI.update(editingRecord.id, data);
        showMessage('更新成功！');
      } else {
        await sleepAPI.create(data);
        showMessage('添加成功！');
      }

      closeModal();
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
    } catch (error) {
      console.error('Failed to save record:', error);
      showMessage('保存失败，请重试！', 'error');
    }
  };

  // 打开删除确认框
  const openDeleteConfirm = (record) => {
    setRecordToDelete(record);
    setDeleteConfirmVisible(true);
  };

  // 删除记录
  const handleDelete = async () => {
    if (!recordToDelete) return;
    try {
      await sleepAPI.delete(recordToDelete.id);
      showMessage('删除成功！');
      setDeleteConfirmVisible(false);
      setRecordToDelete(null);
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
    } catch (error) {
      console.error('Failed to delete record:', error);
      showMessage('删除失败，请重试！', 'error');
    }
  };

  // 渲染睡眠质量分布
  const renderQualityDistribution = () => {
    if (!stats?.qualityDistribution) return null;

    const qualityColors = {
      excellent: 'bg-green-500',
      good: 'bg-blue-500',
      fair: 'bg-yellow-500',
      poor: 'bg-red-500',
    };

    const qualityLabels = {
      excellent: '优秀',
      good: '良好',
      fair: '一般',
      poor: '较差',
    };

    const entries = Object.entries(stats.qualityDistribution);

    return (
      <div className="grid grid-cols-2 gap-2">
        {entries.map(([quality, count]) => (
          <div key={quality} className="flex items-center justify-between text-xs py-0.5">
            <span className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${qualityColors[quality]}`} />
              <span>{qualityLabels[quality]}</span>
            </span>
            <span>{count}次</span>
          </div>
        ))}
      </div>
    );
  };

  // 计算总页数
  const totalPages = Math.ceil(pagination.total / pagination.pageSize);

  // 渲染分页
  const renderPagination = () => {
    const pages = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, pagination.current - Math.floor(maxVisiblePages / 2));
    let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
    
    if (endPage - startPage + 1 < maxVisiblePages) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    return (
      <div className="flex items-center justify-between mt-4">
        <div className="text-sm text-muted-foreground">
          第 {(pagination.current - 1) * pagination.pageSize + 1}-{Math.min(pagination.current * pagination.pageSize, pagination.total)} 条，共 {pagination.total} 条
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(pagination.current - 1)}
            disabled={pagination.current <= 1}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          {pages.map(page => (
            <Button
              key={page}
              variant={page === pagination.current ? 'default' : 'outline'}
              size="sm"
              onClick={() => handlePageChange(page)}
            >
              {page}
            </Button>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(pagination.current + 1)}
            disabled={pagination.current >= totalPages}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* 页面标题 */}
      <h2 className="text-2xl font-semibold flex items-center gap-2 mb-4">
        <Moon className="h-6 w-6" />
        睡眠记录
      </h2>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <Card className="h-28">
          <CardContent className="p-4 flex flex-col justify-center h-full">
            <div className="text-sm text-muted-foreground">总记录数</div>
            <div className="text-2xl font-bold text-blue-500">
              {stats?.totalRecords || 0}
              <span className="text-sm font-normal ml-1">条</span>
            </div>
          </CardContent>
        </Card>
        <Card className="h-28">
          <CardContent className="p-4 flex flex-col justify-center h-full">
            <div className="text-sm text-muted-foreground">平均睡眠时长</div>
            <div className="text-2xl font-bold text-green-500">
              {stats?.avgSleepDuration ? parseFloat(stats.avgSleepDuration).toFixed(1) : 0}
              <span className="text-sm font-normal ml-1">小时</span>
            </div>
          </CardContent>
        </Card>
        <Card className="h-28">
          <CardContent className="p-4 flex flex-col justify-between h-full">
            <div className="text-sm font-semibold">睡眠质量分布</div>
            {renderQualityDistribution()}
          </CardContent>
        </Card>
      </div>

      {/* 搜索和操作栏 */}
      <Card>
        <CardContent className="p-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                className="w-36"
                placeholder="开始日期"
              />
              <span className="text-muted-foreground">至</span>
              <Input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                className="w-36"
                placeholder="结束日期"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button onClick={handleSearch} size="sm">
                <Search className="h-4 w-4 mr-1" />
                搜索
              </Button>
              <Button variant="outline" onClick={handleReset} size="sm">
                重置
              </Button>
            </div>
            <div className="ml-auto">
              <Button onClick={() => openModal()} size="sm">
                <Plus className="h-4 w-4 mr-1" />
                添加记录
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 数据表格 */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>睡眠日期</TableHead>
                <TableHead>就寝时间</TableHead>
                <TableHead>起床时间</TableHead>
                <TableHead>睡眠时长</TableHead>
                <TableHead>睡眠质量</TableHead>
                <TableHead>深度睡眠</TableHead>
                <TableHead>浅度睡眠</TableHead>
                <TableHead>备注</TableHead>
                <TableHead className="w-24">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8">
                    <LoadingSpinner className="py-4" />
                  </TableCell>
                </TableRow>
              ) : records.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    暂无数据
                  </TableCell>
                </TableRow>
              ) : (
                records.map((record) => {
                  const qualityOption = qualityOptions.find(opt => opt.value === record.quality);
                  return (
                    <TableRow key={record.id}>
                      <TableCell>{dayjs(record.sleepDate).format('YYYY-MM-DD')}</TableCell>
                      <TableCell>{record.bedTime || '-'}</TableCell>
                      <TableCell>{record.wakeTime || '-'}</TableCell>
                      <TableCell>{record.duration ? `${record.duration} 小时` : '-'}</TableCell>
                      <TableCell>
                        {qualityOption ? (
                          <Badge variant={qualityOption.variant}>{qualityOption.label}</Badge>
                        ) : '-'}
                      </TableCell>
                      <TableCell>{formatSleepMinutes(record.deepSleep)}</TableCell>
                      <TableCell>{formatSleepMinutes(record.lightSleep)}</TableCell>
                      <TableCell>{record.notes || '-'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openModal(record)}
                            className="h-8 w-8"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openDeleteConfirm(record)}
                            className="h-8 w-8 text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          {pagination.total > 0 && renderPagination()}
        </CardContent>
      </Card>

      {/* 新增/编辑模态框 */}
      <Dialog open={modalVisible} onOpenChange={setModalVisible}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingRecord ? '编辑睡眠记录' : '添加睡眠记录'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* 睡眠日期 */}
            <div className="space-y-2">
              <Label htmlFor="sleepDate" required>睡眠日期</Label>
              <Input
                id="sleepDate"
                type="date"
                value={formData.sleepDate}
                onChange={(e) => updateFormField('sleepDate', e.target.value)}
              />
            </div>

            {/* 就寝时间和起床时间 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="bedTime">就寝时间</Label>
                <Input
                  id="bedTime"
                  type="time"
                  value={formData.bedTime}
                  onChange={(e) => updateFormField('bedTime', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="wakeTime">起床时间</Label>
                <Input
                  id="wakeTime"
                  type="time"
                  value={formData.wakeTime}
                  onChange={(e) => updateFormField('wakeTime', e.target.value)}
                />
              </div>
            </div>

            {/* 睡眠时长和睡眠质量 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="duration">睡眠时长 (小时)</Label>
                <Input
                  id="duration"
                  placeholder="请输入睡眠时长"
                  value={formData.duration}
                  onChange={(e) => updateFormField('duration', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="quality" required>睡眠质量</Label>
                <Select value={formData.quality} onValueChange={(value) => updateFormField('quality', value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="请选择睡眠质量" />
                  </SelectTrigger>
                  <SelectContent>
                    {qualityOptions.map(option => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* 深度睡眠和浅度睡眠 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="deepSleep">深度睡眠 (分钟)</Label>
                <Input
                  id="deepSleep"
                  placeholder="请输入深度睡眠时长"
                  value={formData.deepSleep}
                  onChange={(e) => updateFormField('deepSleep', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lightSleep">浅度睡眠 (分钟)</Label>
                <Input
                  id="lightSleep"
                  placeholder="请输入浅度睡眠时长"
                  value={formData.lightSleep}
                  onChange={(e) => updateFormField('lightSleep', e.target.value)}
                />
              </div>
            </div>

            {/* 备注 */}
            <div className="space-y-2">
              <Label htmlFor="notes">备注</Label>
              <Textarea
                id="notes"
                placeholder="请输入备注信息"
                rows={3}
                value={formData.notes}
                onChange={(e) => updateFormField('notes', e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeModal}>
              取消
            </Button>
            <Button onClick={handleSave}>
              {editingRecord ? '更新' : '添加'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除确认框 */}
      <Dialog open={deleteConfirmVisible} onOpenChange={setDeleteConfirmVisible}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p>确定要删除这条记录吗？此操作不可恢复。</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmVisible(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SleepRecords;