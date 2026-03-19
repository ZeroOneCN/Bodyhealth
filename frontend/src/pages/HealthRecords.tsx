// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  X,
  AlertCircle,
} from 'lucide-react';
import dayjs from 'dayjs';
import { healthAPI } from '../utils/api';
import { toast } from '@/hooks/use-toast';
import { ConfirmDialog, PageHeader, LoadingSpinner, EmptyState, StatCard } from '@/components/common';
import { useFormValidation, commonRules } from '@/hooks/useFormValidation';

// Toast 提示函数
const showToast = (message, type = 'success') => {
  toast({
    title: type === 'success' ? '成功' : '提示',
    description: message,
    variant: type === 'success' ? 'success' : 'destructive',
  });
};

const HealthRecords = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState(null);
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
    recordDate: dayjs().format('YYYY-MM-DD'),
    weight: '',
    height: '',
    waistCircumference: '',
    hipCircumference: '',
    bodyFatPercentage: '',
    systolicBP: '',
    diastolicBP: '',
    heartRate: '',
    bodyTemperature: '',
    bloodSugar: '',
    notes: '',
  });

  // 表单验证
  const { errors, validate, clearErrors } = useFormValidation({
    recordDate: [commonRules.required('请选择记录日期'), commonRules.date('请输入有效的日期')],
    weight: [commonRules.min(1, '体重必须大于0'), commonRules.max(500, '体重不能超过500kg')],
    height: [commonRules.min(50, '身高必须大于50cm'), commonRules.max(300, '身高不能超过300cm')],
    systolicBP: [commonRules.min(60, '收缩压必须大于60'), commonRules.max(250, '收缩压不能超过250')],
    diastolicBP: [commonRules.min(40, '舒张压必须大于40'), commonRules.max(150, '舒张压不能超过150')],
    heartRate: [commonRules.min(30, '心率必须大于30'), commonRules.max(200, '心率不能超过200')],
    bodyTemperature: [commonRules.min(35, '体温必须大于35°C'), commonRules.max(42, '体温不能超过42°C')],
    bloodSugar: [commonRules.min(1, '血糖必须大于0'), commonRules.max(50, '血糖不能超过50')],
  });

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

      const response = await healthAPI.getList(params);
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
      const response = await healthAPI.getStats(30); // 最近30天
      setStats(response);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  }, []);

  useEffect(() => {
    loadRecords();
    loadStats();
  }, [loadRecords, loadStats]);

  // 处理表格分页变化
  const handlePageChange = (newPage) => {
    loadRecords(newPage, pagination.pageSize);
  };

  // 处理每页条数变化
  const handlePageSizeChange = (e) => {
    const newSize = parseInt(e.target.value);
    loadRecords(1, newSize);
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
    if (record) {
      setFormData({
        recordDate: dayjs(record.recordDate).format('YYYY-MM-DD'),
        weight: record.weight || '',
        height: record.height || '',
        waistCircumference: record.waistCircumference || '',
        hipCircumference: record.hipCircumference || '',
        bodyFatPercentage: record.bodyFatPercentage || '',
        systolicBP: record.systolicBP || '',
        diastolicBP: record.diastolicBP || '',
        heartRate: record.heartRate || '',
        bodyTemperature: record.bodyTemperature || '',
        bloodSugar: record.bloodSugar || '',
        notes: record.notes || '',
      });
    } else {
      setFormData({
        recordDate: dayjs().format('YYYY-MM-DD'),
        weight: '',
        height: '',
        waistCircumference: '',
        hipCircumference: '',
        bodyFatPercentage: '',
        systolicBP: '',
        diastolicBP: '',
        heartRate: '',
        bodyTemperature: '',
        bloodSugar: '',
        notes: '',
      });
    }
    setModalVisible(true);
  };

  // 关闭模态框
  const closeModal = () => {
    setModalVisible(false);
    setEditingRecord(null);
    clearErrors();
  };

  // 处理表单字段变化
  const handleFormChange = (field, value) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // 保存记录
  const handleSave = async () => {
    try {
      // 准备验证数据
      const dataToValidate = {
        ...formData,
        weight: formData.weight ? parseFloat(formData.weight) : undefined,
        height: formData.height ? parseFloat(formData.height) : undefined,
        waistCircumference: formData.waistCircumference ? parseFloat(formData.waistCircumference) : undefined,
        hipCircumference: formData.hipCircumference ? parseFloat(formData.hipCircumference) : undefined,
        bodyFatPercentage: formData.bodyFatPercentage ? parseFloat(formData.bodyFatPercentage) : undefined,
        systolicBP: formData.systolicBP ? parseInt(formData.systolicBP) : undefined,
        diastolicBP: formData.diastolicBP ? parseInt(formData.diastolicBP) : undefined,
        heartRate: formData.heartRate ? parseInt(formData.heartRate) : undefined,
        bodyTemperature: formData.bodyTemperature ? parseFloat(formData.bodyTemperature) : undefined,
        bloodSugar: formData.bloodSugar ? parseFloat(formData.bloodSugar) : undefined,
      };

      // 验证表单
      if (!validate(dataToValidate)) {
        return;
      }

      const data = {
        ...formData,
        recordDate: formData.recordDate,
      };

      // 处理空字符串转为 null
      Object.keys(data).forEach((key) => {
        if (data[key] === '') {
          data[key] = null;
        }
      });

      // 处理 notes
      if (typeof data.notes === 'string') {
        const trimmed = data.notes.trim();
        data.notes = trimmed.length > 0 ? trimmed : null;
      }

      if (editingRecord) {
        await healthAPI.update(editingRecord.id, data);
        showToast('更新成功！');
      } else {
        await healthAPI.create(data);
        showToast('添加成功！');
      }

      closeModal();
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
    } catch (error) {
      console.error('Failed to save record:', error);
      showToast('保存失败，请重试！', 'error');
    }
  };

  // 删除记录
  const handleDelete = async () => {
    if (!recordToDelete) return;
    try {
      await healthAPI.delete(recordToDelete.id);
      showToast('删除成功！');
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
    } catch (error) {
      console.error('Failed to delete record:', error);
      showToast('删除失败，请重试！', 'error');
    }
    setRecordToDelete(null);
  };

  // 打开删除确认框
  const openDeleteConfirm = (record) => {
    setRecordToDelete(record);
    setDeleteConfirmOpen(true);
  };

  // 获取血压标签颜色
  const getBloodPressureBadgeVariant = (systolic, diastolic) => {
    const s = parseInt(systolic);
    const d = parseInt(diastolic);
    if (s >= 140 || d >= 90) return 'destructive';
    if (s >= 130 || d >= 80) return 'warning';
    return 'success';
  };

  // 获取心率标签颜色
  const getHeartRateBadgeVariant = (rate) => {
    const r = parseInt(rate);
    if (r < 50 || r > 120) return 'destructive';
    if (r < 60 || r > 100) return 'warning';
    return 'success';
  };

  // 获取体温标签颜色
  const getTemperatureBadgeVariant = (temp) => {
    const t = parseFloat(temp);
    if (t < 35.0 || t > 38.0) return 'destructive';
    if (t < 36.0 || t > 37.5) return 'warning';
    return 'success';
  };

  // 获取血糖标签颜色
  const getBloodSugarBadgeVariant = (sugar) => {
    const s = parseFloat(sugar);
    if (s < 3.0 || s > 7.8) return 'destructive';
    if (s < 3.9 || s > 6.1) return 'warning';
    return 'success';
  };

  // 计算分页信息
  const totalPages = Math.ceil(pagination.total / pagination.pageSize);
  const startItem = (pagination.current - 1) * pagination.pageSize + 1;
  const endItem = Math.min(pagination.current * pagination.pageSize, pagination.total);

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <h2 className="text-2xl font-bold">健康记录</h2>

      {/* 统计卡片 */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          <StatCard
            title="平均体重"
            value={stats.avgWeight ? parseFloat(stats.avgWeight).toFixed(1) : 0}
            unit="kg"
          />
          <StatCard
            title="平均收缩压"
            value={stats.avgSystolicBP ? parseFloat(stats.avgSystolicBP).toFixed(0) : 0}
            unit="mmHg"
          />
          <StatCard
            title="平均舒张压"
            value={stats.avgDiastolicBP ? parseFloat(stats.avgDiastolicBP).toFixed(0) : 0}
            unit="mmHg"
          />
          <StatCard
            title="平均心率"
            value={stats.avgHeartRate ? parseFloat(stats.avgHeartRate).toFixed(0) : 0}
            unit="bpm"
          />
          <StatCard
            title="平均体温"
            value={stats.avgBodyTemperature ? parseFloat(stats.avgBodyTemperature).toFixed(1) : 0}
            unit="°C"
          />
          <StatCard
            title="平均血糖"
            value={stats.avgBloodSugar ? parseFloat(stats.avgBloodSugar).toFixed(1) : 0}
            unit="mmol/L"
          />
        </div>
      )}

      {/* 搜索和操作栏 */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap gap-4 items-center">
            <div className="flex flex-wrap gap-2 items-center">
              <div className="flex items-center gap-2">
                <Label className="whitespace-nowrap">开始日期</Label>
                <Input
                  type="date"
                  value={filters.startDate}
                  onChange={(e) =>
                    setFilters({ ...filters, startDate: e.target.value })
                  }
                  className="w-[160px]"
                />
              </div>
              <div className="flex items-center gap-2">
                <Label className="whitespace-nowrap">结束日期</Label>
                <Input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) =>
                    setFilters({ ...filters, endDate: e.target.value })
                  }
                  className="w-[160px]"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleSearch}>
                <Search className="h-4 w-4 mr-2" />
                搜索
              </Button>
              <Button variant="outline" onClick={handleReset}>
                重置
              </Button>
            </div>
            <div className="ml-auto">
              <Button onClick={() => openModal()}>
                <Plus className="h-4 w-4 mr-2" />
                添加记录
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 数据表格 */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap">记录日期</TableHead>
                  <TableHead className="whitespace-nowrap">体重 (kg)</TableHead>
                  <TableHead className="whitespace-nowrap">身高 (cm)</TableHead>
                  <TableHead className="whitespace-nowrap">腰围 (cm)</TableHead>
                  <TableHead className="whitespace-nowrap">臀围 (cm)</TableHead>
                  <TableHead className="whitespace-nowrap">体脂率 (%)</TableHead>
                  <TableHead className="whitespace-nowrap">血压 (mmHg)</TableHead>
                  <TableHead className="whitespace-nowrap">心率 (bpm)</TableHead>
                  <TableHead className="whitespace-nowrap">体温 (°C)</TableHead>
                  <TableHead className="whitespace-nowrap">血糖 (mmol/L)</TableHead>
                  <TableHead className="whitespace-nowrap">备注</TableHead>
                  <TableHead className="whitespace-nowrap w-[100px]">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-8">
                      <LoadingSpinner className="py-4" />
                    </TableCell>
                  </TableRow>
                ) : records.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-8">
                      暂无数据
                    </TableCell>
                  </TableRow>
                ) : (
                  records.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="whitespace-nowrap">
                        {dayjs(record.recordDate).format('YYYY-MM-DD')}
                      </TableCell>
                      <TableCell>
                        {record.weight ? `${record.weight} kg` : '-'}
                      </TableCell>
                      <TableCell>
                        {record.height ? `${record.height} cm` : '-'}
                      </TableCell>
                      <TableCell>
                        {record.waistCircumference
                          ? `${record.waistCircumference} cm`
                          : '-'}
                      </TableCell>
                      <TableCell>
                        {record.hipCircumference
                          ? `${record.hipCircumference} cm`
                          : '-'}
                      </TableCell>
                      <TableCell>
                        {record.bodyFatPercentage
                          ? `${record.bodyFatPercentage} %`
                          : '-'}
                      </TableCell>
                      <TableCell>
                        {record.systolicBP && record.diastolicBP ? (
                          <Badge
                            variant={getBloodPressureBadgeVariant(
                              record.systolicBP,
                              record.diastolicBP
                            )}
                          >
                            {record.systolicBP}/{record.diastolicBP}
                          </Badge>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>
                        {record.heartRate ? (
                          <Badge
                            variant={getHeartRateBadgeVariant(record.heartRate)}
                          >
                            {record.heartRate} bpm
                          </Badge>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>
                        {record.bodyTemperature ? (
                          <Badge
                            variant={getTemperatureBadgeVariant(
                              record.bodyTemperature
                            )}
                          >
                            {record.bodyTemperature} °C
                          </Badge>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell>
                        {record.bloodSugar ? (
                          <Badge
                            variant={getBloodSugarBadgeVariant(record.bloodSugar)}
                          >
                            {record.bloodSugar} mmol/L
                          </Badge>
                        ) : (
                          '-'
                        )}
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate">
                        {typeof record.notes === 'string' ? record.notes : ''}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openModal(record)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openDeleteConfirm(record)}
                          >
                            <Trash2 className="h-4 w-4 text-red-500" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* 分页控件 */}
          <div className="flex flex-wrap items-center justify-between gap-4 p-4 border-t">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>
                第 {startItem}-{endItem} 条，共 {pagination.total} 条
              </span>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-sm">每页</span>
                <select
                  value={pagination.pageSize}
                  onChange={handlePageSizeChange}
                  className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
                <span className="text-sm">条</span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.current === 1}
                  onClick={() => handlePageChange(1)}
                >
                  首页
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.current === 1}
                  onClick={() => handlePageChange(pagination.current - 1)}
                >
                  上一页
                </Button>
                <span className="px-3 text-sm">
                  {pagination.current} / {totalPages || 1}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.current >= totalPages}
                  onClick={() => handlePageChange(pagination.current + 1)}
                >
                  下一页
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.current >= totalPages}
                  onClick={() => handlePageChange(totalPages)}
                >
                  末页
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 新增/编辑模态框 */}
      <Dialog open={modalVisible} onOpenChange={setModalVisible}>
        <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingRecord ? '编辑健康记录' : '添加健康记录'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* 记录日期 */}
            <div className="space-y-2">
              <Label htmlFor="recordDate" required>记录日期</Label>
              <Input
                id="recordDate"
                type="date"
                value={formData.recordDate}
                onChange={(e) => handleFormChange('recordDate', e.target.value)}
              />
            </div>

            {/* 体重和心率 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="weight">体重 (kg)</Label>
                <Input
                  id="weight"
                  placeholder="请输入体重"
                  value={formData.weight}
                  onChange={(e) => handleFormChange('weight', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="heartRate">心率 (bpm)</Label>
                <Input
                  id="heartRate"
                  placeholder="请输入心率"
                  value={formData.heartRate}
                  onChange={(e) => handleFormChange('heartRate', e.target.value)}
                />
              </div>
            </div>

            {/* 身高和腰围 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="height">身高 (cm)</Label>
                <Input
                  id="height"
                  placeholder="请输入身高"
                  value={formData.height}
                  onChange={(e) => handleFormChange('height', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="waistCircumference">腰围 (cm)</Label>
                <Input
                  id="waistCircumference"
                  placeholder="请输入腰围"
                  value={formData.waistCircumference}
                  onChange={(e) =>
                    handleFormChange('waistCircumference', e.target.value)
                  }
                />
              </div>
            </div>

            {/* 臀围和体脂率 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="hipCircumference">臀围 (cm)</Label>
                <Input
                  id="hipCircumference"
                  placeholder="请输入臀围"
                  value={formData.hipCircumference}
                  onChange={(e) =>
                    handleFormChange('hipCircumference', e.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bodyFatPercentage">体脂率 (%)</Label>
                <Input
                  id="bodyFatPercentage"
                  placeholder="请输入体脂率"
                  value={formData.bodyFatPercentage}
                  onChange={(e) =>
                    handleFormChange('bodyFatPercentage', e.target.value)
                  }
                />
              </div>
            </div>

            {/* 收缩压和舒张压 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="systolicBP">收缩压 (mmHg)</Label>
                <Input
                  id="systolicBP"
                  placeholder="请输入收缩压"
                  value={formData.systolicBP}
                  onChange={(e) => handleFormChange('systolicBP', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="diastolicBP">舒张压 (mmHg)</Label>
                <Input
                  id="diastolicBP"
                  placeholder="请输入舒张压"
                  value={formData.diastolicBP}
                  onChange={(e) =>
                    handleFormChange('diastolicBP', e.target.value)
                  }
                />
              </div>
            </div>

            {/* 体温和血糖 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="bodyTemperature">体温 (°C)</Label>
                <Input
                  id="bodyTemperature"
                  placeholder="请输入体温"
                  value={formData.bodyTemperature}
                  onChange={(e) =>
                    handleFormChange('bodyTemperature', e.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="bloodSugar">血糖 (mmol/L)</Label>
                <Input
                  id="bloodSugar"
                  placeholder="请输入血糖值"
                  value={formData.bloodSugar}
                  onChange={(e) => handleFormChange('bloodSugar', e.target.value)}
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
                onChange={(e) => handleFormChange('notes', e.target.value)}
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

      {/* 删除确认对话框 */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        onConfirm={handleDelete}
        title="确认删除"
      >
        <div className="flex items-center gap-2">
          <AlertCircle className="h-5 w-5 text-red-500" />
          <span>确定要删除这条记录吗？此操作不可恢复。</span>
        </div>
      </ConfirmDialog>
    </div>
  );
};

export default HealthRecords;