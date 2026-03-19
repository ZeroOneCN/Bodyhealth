// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  FileText,
  FlaskConical,
  AlertTriangle,
  Upload,
  MinusCircle,
  Save,
  ChevronLeft,
  ChevronRight,
  FileUp,
} from 'lucide-react';
import { biochemicalAPI } from '../utils/api';
import { toast } from '@/hooks/use-toast';
import { StatCard, LoadingSpinner } from '@/components/common';

// Toast 辅助函数
const showToast = (message: string, type: 'success' | 'error' | 'warning' = 'success') => {
  toast({
    title: type === 'success' ? '成功' : type === 'error' ? '错误' : '警告',
    description: message,
    variant: type === 'error' ? 'destructive' : 'default',
  });
};

const DEFAULT_UNITS = ['μmol/L', 'mmol/L', 'g/L', 'U/L', 'mL/(min*1.73m²)'].map((u) => ({
  unit_code: u,
  unit_label: u
}));

const BiochemicalTests = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [submitMode, setSubmitMode] = useState('close');
  const [units, setUnits] = useState(DEFAULT_UNITS);
  const [unitsLoading, setUnitsLoading] = useState(false);

  // 表单状态
  const [formData, setFormData] = useState({
    testDate: '',
    testType: '',
    testName: '',
    value: '',
    unit: '',
    referenceRange: '',
    notes: ''
  });

  const [batchModalVisible, setBatchModalVisible] = useState(false);
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [templateNameModalVisible, setTemplateNameModalVisible] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);

  // 批量表单状态
  const [batchFormData, setBatchFormData] = useState({
    testDate: '',
    testType: '生化检查',
    templateId: '',
    tests: [{ testName: '', testValue: '', testUnit: DEFAULT_UNITS[0].unit_label, referenceRange: '' }]
  });

  const [importModalVisible, setImportModalVisible] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importRows, setImportRows] = useState([]);
  const [importErrors, setImportErrors] = useState([]);
  const [importFormData, setImportFormData] = useState({
    testDate: '',
    testType: '生化检查'
  });
  const [importFile, setImportFile] = useState(null);

  const [searchText, setSearchText] = useState('');
  const [dateRangeStart, setDateRangeStart] = useState('');
  const [dateRangeEnd, setDateRangeEnd] = useState('');
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [statistics, setStatistics] = useState({
    totalRecords: 0,
    abnormalCount: 0,
    recentTestDate: null
  });

  // 删除确认对话框状态
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const [deleteTemplateConfirmOpen, setDeleteTemplateConfirmOpen] = useState(false);

  const loadTemplates = useCallback(async () => {
    try {
      const res = await biochemicalAPI.getTemplates();
      const list = Array.isArray(res?.templates) ? res.templates : [];
      setTemplates(list);
    } catch (_) {
      setTemplates([]);
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const applyTemplateToBatchForm = (templateId) => {
    const tmpl = templates.find((t) => String(t.id) === String(templateId));
    if (!tmpl) return;

    const defaultUnit = units?.[0]?.unit_label || DEFAULT_UNITS[0].unit_label;
    const mappedTests = (tmpl.items || [])
      .map((it) => ({
        testName: String(it?.test_name ?? '').trim(),
        testValue: '',
        testUnit: String(it?.test_unit ?? '').trim() || defaultUnit,
        referenceRange: String(it?.reference_range ?? '').trim()
      }))
      .filter((it) => it.testName);

    setBatchFormData(prev => ({
      ...prev,
      templateId: tmpl.id,
      testType: tmpl.test_type || prev.testType,
      tests: mappedTests.length > 0
        ? mappedTests
        : [{ testName: '', testValue: '', testUnit: defaultUnit, referenceRange: '' }]
    }));
  };

  const openSaveTemplateModal = () => {
    const testType = String(batchFormData?.testType || '').trim();
    const suggested = testType || '模板';
    setTemplateName(suggested);
    setTemplateNameModalVisible(true);
  };

  const saveCurrentBatchAsTemplate = async () => {
    const name = String(templateName || '').trim();
    if (!name) {
      showToast('请输入模板名称', 'error');
      return;
    }

    const testType = String(batchFormData?.testType || '').trim();
    const items = (batchFormData?.tests || [])
      .map((t) => ({
        testName: String(t?.testName ?? '').trim(),
        testUnit: String(t?.testUnit ?? '').trim(),
        referenceRange: String(t?.referenceRange ?? '').trim()
      }))
      .filter((it) => it.testName);

    if (!testType) {
      showToast('请先填写检查类型', 'error');
      return;
    }
    if (items.length === 0) {
      showToast('请先填写至少一个项目', 'error');
      return;
    }
    if (items.some((it) => !it.testUnit)) {
      showToast('请为模板中的项目选择单位', 'error');
      return;
    }

    try {
      const payload = {
        name,
        test_type: testType,
        items: items.map((it) => ({
          test_name: it.testName,
          test_unit: it.testUnit,
          reference_range: it.referenceRange || undefined
        }))
      };
      const res = await biochemicalAPI.createTemplate(payload);
      const created = res?.template;
      setTemplateNameModalVisible(false);
      setTemplateName('');
      await loadTemplates();
      if (created?.id !== undefined && created?.id !== null) {
        setSelectedTemplateId(created.id);
        setBatchFormData(prev => ({ ...prev, templateId: created.id }));
      }
      showToast('模板已保存');
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      showToast(backendMsg || '保存模板失败', 'error');
    }
  };

  const deleteTemplate = async (templateId) => {
    const id = Number.parseInt(String(templateId), 10);
    if (!Number.isInteger(id)) return;
    try {
      await biochemicalAPI.deleteTemplate(id);
      if (String(selectedTemplateId) === String(id)) {
        setSelectedTemplateId(null);
        setBatchFormData(prev => ({ ...prev, templateId: '' }));
      }
      await loadTemplates();
      showToast('模板已删除');
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      showToast(backendMsg || '删除模板失败', 'error');
    }
  };

  const loadUnits = async () => {
    setUnitsLoading(true);
    try {
      const res = await biochemicalAPI.getUnits();
      const list = Array.isArray(res?.units) ? res.units : [];
      if (list.length > 0) {
        setUnits(list);
        return;
      }
      setUnits(DEFAULT_UNITS);
    } catch (_) {
      setUnits(DEFAULT_UNITS);
    } finally {
      setUnitsLoading(false);
    }
  };

  // 获取记录列表
  const fetchRecords = useCallback(async (page = 1, pageSize = 10) => {
    setLoading(true);
    try {
      const startDate = dateRangeStart || undefined;
      const endDate = dateRangeEnd || undefined;
      const params = {
        page,
        limit: pageSize,
        search: searchText,
        startDate,
        endDate
      };

      const [response, statsRes] = await Promise.all([
        biochemicalAPI.getRecords(params),
        biochemicalAPI.getTestsStats({ startDate, endDate })
      ]);
      setRecords(response.records || []);
      setPagination({
        current: page,
        pageSize,
        total: response.total || 0
      });

      // 更新统计信息
      const stats = statsRes?.stats || {};
      setStatistics({
        totalRecords: stats.totalChecks ?? 0,
        abnormalCount: stats.abnormalIndicators ?? 0,
        recentTestDate: stats.recentTestDate || null
      });
    } catch (error) {
      showToast('获取生化检查记录失败', 'error');
    } finally {
      setLoading(false);
    }
  }, [searchText, dateRangeStart, dateRangeEnd]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  useEffect(() => {
    loadUnits();
  }, []);

  // 处理表格分页
  const handlePageChange = (newPage) => {
    fetchRecords(newPage, pagination.pageSize);
  };

  // 显示添加/编辑模态框
  const showModal = (record = null) => {
    setEditingRecord(record);
    setModalVisible(true);
    setSubmitMode('close');
    if (record) {
      setFormData({
        testDate: record.testDate ? record.testDate.split('T')[0] : '',
        testType: record.testType || '',
        testName: record.testName || '',
        value: record.value !== null && record.value !== undefined ? String(record.value) : '',
        unit: record.unit || '',
        referenceRange: record.referenceRange || '',
        notes: record.notes || ''
      });
    } else {
      setFormData({
        testDate: new Date().toISOString().split('T')[0],
        testType: '',
        testName: '',
        value: '',
        unit: '',
        referenceRange: '',
        notes: ''
      });
    }
  };

  // 处理表单提交
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = {
        testDate: formData.testDate,
        testType: formData.testType,
        testName: formData.testName,
        value: formData.value,
        unit: formData.unit,
        referenceRange: formData.referenceRange,
        notes: formData.notes
      };

      if (editingRecord) {
        await biochemicalAPI.updateRecord(editingRecord.id, data);
        showToast('更新生化检查记录成功');
      } else {
        await biochemicalAPI.createRecord(data);
        showToast('添加生化检查记录成功');
      }

      fetchRecords(pagination.current, pagination.pageSize);
      if (editingRecord || submitMode !== 'continue') {
        setModalVisible(false);
        return;
      }

      // 继续添加模式
      setFormData(prev => ({
        ...prev,
        testName: '',
        value: '',
        referenceRange: '',
        notes: ''
      }));
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      if (typeof backendMsg === 'string' && backendMsg.includes('test_unit') && backendMsg.includes('empty')) {
        showToast('单位不能为空，请选择单位', 'error');
        return;
      }
      showToast(backendMsg || (editingRecord ? '更新记录失败' : '添加记录失败'), 'error');
    }
  };

  // 删除记录
  const handleDelete = async (id) => {
    try {
      await biochemicalAPI.deleteRecord(id);
      showToast('删除记录成功');
      fetchRecords(pagination.current, pagination.pageSize);
    } catch (error) {
      showToast('删除记录失败', 'error');
    } finally {
      setDeleteConfirmOpen(false);
      setDeleteTargetId(null);
    }
  };

  const showBatchModal = () => {
    loadTemplates();
    setBatchModalVisible(true);
    setSelectedTemplateId(null);
    const defaultUnit = units?.[0]?.unit_label || DEFAULT_UNITS[0].unit_label;
    setBatchFormData({
      testDate: new Date().toISOString().split('T')[0],
      testType: '生化检查',
      templateId: '',
      tests: [{ testName: '', testValue: '', testUnit: defaultUnit, referenceRange: '' }]
    });
  };

  const handleBatchSubmit = async (e) => {
    e.preventDefault();
    setBatchSubmitting(true);
    try {
      const payload = {
        test_date: batchFormData.testDate,
        test_type: batchFormData.testType,
        tests: (batchFormData.tests || []).map((t) => ({
          test_name: t.testName,
          test_value: t.testValue,
          test_unit: t.testUnit,
          reference_range: t.referenceRange
        }))
      };
      await biochemicalAPI.createBatch(payload);
      showToast('批量添加成功');
      setBatchModalVisible(false);
      fetchRecords(1, pagination.pageSize);
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      showToast(backendMsg || '批量添加失败', 'error');
    } finally {
      setBatchSubmitting(false);
    }
  };

  const parseImportFile = async (file) => {
    setImporting(true);
    setImportRows([]);
    setImportErrors([]);
    try {
      const res = await biochemicalAPI.parseImport(file);
      const rows = Array.isArray(res?.rows) ? res.rows : [];
      const errors = Array.isArray(res?.errors) ? res.errors : [];
      setImportRows(rows);
      setImportErrors(errors);
      if (errors.length > 0) {
        showToast('文件解析存在问题，请先修正后再导入', 'warning');
      } else if (rows.length === 0) {
        showToast('未解析到可导入的行', 'warning');
      } else {
        showToast(`解析成功：${rows.length} 行`);
      }
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      showToast(backendMsg || '解析失败', 'error');
    } finally {
      setImporting(false);
    }
  };

  const showImportModal = () => {
    setImportModalVisible(true);
    setImportRows([]);
    setImportErrors([]);
    setImportFile(null);
    setImportFormData({
      testDate: new Date().toISOString().split('T')[0],
      testType: '生化检查'
    });
  };

  const handleImportCreate = async () => {
    try {
      const payload = {
        test_date: importFormData.testDate,
        test_type: importFormData.testType,
        tests: importRows
      };
      await biochemicalAPI.createBatch(payload);
      showToast('导入创建成功');
      setImportModalVisible(false);
      fetchRecords(1, pagination.pageSize);
    } catch (error) {
      const backendMsg = error?.response?.data?.error || error?.response?.data?.message;
      if (backendMsg) {
        showToast(backendMsg, 'error');
      }
    }
  };

  // 获取状态标签
  const getStatusBadge = (status) => {
    const statusMap = {
      normal: { variant: 'success', text: '正常' },
      abnormal: { variant: 'destructive', text: '异常' },
      borderline: { variant: 'warning', text: '临界' }
    };
    const config = statusMap[status] || { variant: 'secondary', text: '未知' };
    return <Badge variant={config.variant}>{config.text}</Badge>;
  };

  // 格式化日期显示
  const formatDate = (date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  };

  const selectedTemplate = templates.find((t) => String(t.id) === String(selectedTemplateId));
  const deleteTemplateDisabled = !selectedTemplateId || selectedTemplate?.is_public === true;

  // 计算分页
  const totalPages = Math.ceil(pagination.total / pagination.pageSize);
  const startIndex = (pagination.current - 1) * pagination.pageSize;

  return (
    <div className="p-6 space-y-6">
      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="总检查次数"
          value={statistics.totalRecords}
          icon={<FileText className="h-4 w-4" />}
        />
        <StatCard
          title="异常指标数"
          value={statistics.abnormalCount}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatCard
          title="最近检查"
          value={statistics.recentTestDate ? formatDate(statistics.recentTestDate) : '暂无'}
          icon={<FlaskConical className="h-4 w-4" />}
        />
      </div>

      {/* 主要内容卡片 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>生化检查记录</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" onClick={showImportModal}>
              <FileUp className="h-4 w-4 mr-2" />
              导入(xlsx/csv)
            </Button>
            <Button variant="outline" onClick={showBatchModal}>
              <Plus className="h-4 w-4 mr-2" />
              批量录入
            </Button>
            <Button onClick={() => showModal()}>
              <Plus className="h-4 w-4 mr-2" />
              添加记录
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* 搜索和筛选 */}
          <div className="flex flex-col md:flex-row gap-4 mb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="搜索项目或备注"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Input
                type="date"
                placeholder="开始日期"
                value={dateRangeStart}
                onChange={(e) => setDateRangeStart(e.target.value)}
                className="w-40"
              />
              <Input
                type="date"
                placeholder="结束日期"
                value={dateRangeEnd}
                onChange={(e) => setDateRangeEnd(e.target.value)}
                className="w-40"
              />
            </div>
          </div>

          {/* 记录表格 */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>检查日期</TableHead>
                  <TableHead>检查类型</TableHead>
                  <TableHead>项目</TableHead>
                  <TableHead>检查值</TableHead>
                  <TableHead>参考范围</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>备注</TableHead>
                  <TableHead className="text-center">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8">
                      <LoadingSpinner className="py-4" />
                    </TableCell>
                  </TableRow>
                ) : records.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      暂无数据
                    </TableCell>
                  </TableRow>
                ) : (
                  records.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>{formatDate(record.testDate)}</TableCell>
                      <TableCell>{record.testType}</TableCell>
                      <TableCell>{record.testName}</TableCell>
                      <TableCell>
                        {record.value !== null && record.value !== undefined
                          ? `${Number(record.value).toFixed(2)} ${record.unit || ''}`.trim()
                          : ''}
                      </TableCell>
                      <TableCell>{record.referenceRange}</TableCell>
                      <TableCell>{getStatusBadge(record.status)}</TableCell>
                      <TableCell>{record.notes}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => showModal(record)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              setDeleteTargetId(record.id);
                              setDeleteConfirmOpen(true);
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* 分页 */}
          {pagination.total > 0 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                显示 {startIndex + 1}-{Math.min(startIndex + pagination.pageSize, pagination.total)} 条，共 {pagination.total} 条
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.current - 1)}
                  disabled={pagination.current <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                  上一页
                </Button>
                <span className="text-sm">
                  第 {pagination.current} / {totalPages} 页
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.current + 1)}
                  disabled={pagination.current >= totalPages}
                >
                  下一页
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 添加/编辑对话框 */}
      <Dialog open={modalVisible} onOpenChange={setModalVisible}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingRecord ? '编辑生化检查记录' : '添加生化检查记录'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="testDate" required>检查日期</Label>
                <Input
                  id="testDate"
                  type="date"
                  value={formData.testDate}
                  onChange={(e) => setFormData({ ...formData, testDate: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="testType" required>检查类型</Label>
                <Input
                  id="testType"
                  placeholder="如：血糖、血脂、肝功能等"
                  value={formData.testType}
                  onChange={(e) => setFormData({ ...formData, testType: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="testName" required>项目</Label>
                <Input
                  id="testName"
                  placeholder="如：尿素、尿酸、ALT、AST 等"
                  value={formData.testName}
                  onChange={(e) => setFormData({ ...formData, testName: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="value" required>检查值</Label>
                <Input
                  id="value"
                  type="number"
                  step="0.01"
                  placeholder="数值"
                  value={formData.value}
                  onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="unit" required>单位</Label>
                <Select
                  value={formData.unit}
                  onValueChange={(value) => setFormData({ ...formData, unit: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择单位" />
                  </SelectTrigger>
                  <SelectContent>
                    {(Array.isArray(units) ? units : DEFAULT_UNITS).map((u) => (
                      <SelectItem key={u.unit_code || u.unit_label} value={u.unit_label}>
                        {u.unit_label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="referenceRange">参考范围</Label>
              <Input
                id="referenceRange"
                placeholder="如：3.9-6.1 mmol/L"
                value={formData.referenceRange}
                onChange={(e) => setFormData({ ...formData, referenceRange: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">备注</Label>
              <Textarea
                id="notes"
                rows={3}
                placeholder="记录医生建议、注意事项等"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalVisible(false)}>
                取消
              </Button>
              {editingRecord ? (
                <Button type="submit">更新</Button>
              ) : (
                <>
                  <Button
                    type="submit"
                    onClick={() => setSubmitMode('close')}
                  >
                    添加
                  </Button>
                  <Button
                    type="submit"
                    variant="secondary"
                    onClick={() => setSubmitMode('continue')}
                  >
                    继续添加
                  </Button>
                </>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 批量录入对话框 */}
      <Dialog open={batchModalVisible} onOpenChange={setBatchModalVisible}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>批量录入生化检查</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleBatchSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="batchTestDate" required>检查日期</Label>
                <Input
                  id="batchTestDate"
                  type="date"
                  value={batchFormData.testDate}
                  onChange={(e) => setBatchFormData({ ...batchFormData, testDate: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="batchTestType" required>检查类型</Label>
                <Input
                  id="batchTestType"
                  placeholder="如：血糖、血脂、肝功能等"
                  value={batchFormData.testType}
                  onChange={(e) => setBatchFormData({ ...batchFormData, testType: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="templateId">模板</Label>
                <Select
                  value={batchFormData.templateId ? String(batchFormData.templateId) : ''}
                  onValueChange={(value) => {
                    if (!value) {
                      setSelectedTemplateId(null);
                      setBatchFormData({ ...batchFormData, templateId: '' });
                      return;
                    }
                    setSelectedTemplateId(value);
                    applyTemplateToBatchForm(value);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="选择模板后自动填充" />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.name}{t.is_public ? '（公用）' : ''}{t.test_type ? `（${t.test_type}）` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={openSaveTemplateModal}>
                <Save className="h-4 w-4 mr-2" />
                保存为模板
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={deleteTemplateDisabled}
                onClick={() => setDeleteTemplateConfirmOpen(true)}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                删除模板
              </Button>
            </div>

            <Separator />

            {/* 测试项目列表 */}
            <div className="space-y-2">
              {batchFormData.tests.map((test, index) => (
                <div key={index} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-3">
                    <Input
                      placeholder="项目"
                      value={test.testName}
                      onChange={(e) => {
                        const newTests = [...batchFormData.tests];
                        newTests[index].testName = e.target.value;
                        setBatchFormData({ ...batchFormData, tests: newTests });
                      }}
                    />
                  </div>
                  <div className="col-span-2">
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="结果"
                      value={test.testValue}
                      onChange={(e) => {
                        const newTests = [...batchFormData.tests];
                        newTests[index].testValue = e.target.value;
                        setBatchFormData({ ...batchFormData, tests: newTests });
                      }}
                    />
                  </div>
                  <div className="col-span-3">
                    <Select
                      value={test.testUnit}
                      onValueChange={(value) => {
                        const newTests = [...batchFormData.tests];
                        newTests[index].testUnit = value;
                        setBatchFormData({ ...batchFormData, tests: newTests });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="单位" />
                      </SelectTrigger>
                      <SelectContent>
                        {(Array.isArray(units) ? units : DEFAULT_UNITS).map((u) => (
                          <SelectItem key={u.unit_code || u.unit_label} value={u.unit_label}>
                            {u.unit_label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="col-span-3">
                    <Input
                      placeholder="参考值/范围"
                      value={test.referenceRange}
                      onChange={(e) => {
                        const newTests = [...batchFormData.tests];
                        newTests[index].referenceRange = e.target.value;
                        setBatchFormData({ ...batchFormData, tests: newTests });
                      }}
                    />
                  </div>
                  <div className="col-span-1">
                    {batchFormData.tests.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          const newTests = batchFormData.tests.filter((_, i) => i !== index);
                          setBatchFormData({ ...batchFormData, tests: newTests });
                        }}
                      >
                        <MinusCircle className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  const defaultUnit = units?.[0]?.unit_label || DEFAULT_UNITS[0].unit_label;
                  setBatchFormData({
                    ...batchFormData,
                    tests: [...batchFormData.tests, { testName: '', testValue: '', testUnit: defaultUnit, referenceRange: '' }]
                  });
                }}
              >
                增加一行
              </Button>
            </div>

            <Separator />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBatchModalVisible(false)}>
                取消
              </Button>
              <Button type="submit" disabled={batchSubmitting}>
                {batchSubmitting ? '提交中...' : '提交批量'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 保存模板对话框 */}
      <Dialog open={templateNameModalVisible} onOpenChange={setTemplateNameModalVisible}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>保存为模板</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="templateName" required>模板名称</Label>
              <Input
                id="templateName"
                placeholder="模板名称"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    saveCurrentBatchAsTemplate();
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTemplateNameModalVisible(false)}>
              取消
            </Button>
            <Button onClick={saveCurrentBatchAsTemplate}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 导入对话框 */}
      <Dialog open={importModalVisible} onOpenChange={setImportModalVisible}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>导入生化检查（xlsx/csv）</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="importTestDate" required>检查日期</Label>
                <Input
                  id="importTestDate"
                  type="date"
                  value={importFormData.testDate}
                  onChange={(e) => setImportFormData({ ...importFormData, testDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="importTestType" required>检查类型</Label>
                <Input
                  id="importTestType"
                  placeholder="如：血糖、血脂、肝功能等"
                  value={importFormData.testType}
                  onChange={(e) => setImportFormData({ ...importFormData, testType: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>选择文件</Label>
              <Input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setImportFile(file);
                    parseImportFile(file);
                  }
                }}
              />
              <p className="text-sm text-muted-foreground">
                表头支持：项目｜结果｜参考值｜单位（也兼容部分英文/别名）
              </p>
            </div>

            {importErrors.length > 0 && (
              <div className="space-y-2">
                <Label className="text-destructive">解析问题</Label>
                <ul className="list-disc list-inside text-sm text-destructive space-y-1">
                  {importErrors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {importRows.length > 0 && (
              <>
                <Separator />
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>项目</TableHead>
                        <TableHead>结果</TableHead>
                        <TableHead>单位</TableHead>
                        <TableHead>参考值</TableHead>
                        <TableHead>备注</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importRows.map((row, idx) => (
                        <TableRow key={idx}>
                          <TableCell>{row.test_name}</TableCell>
                          <TableCell>{row.test_value}</TableCell>
                          <TableCell>{row.test_unit}</TableCell>
                          <TableCell>{row.reference_range}</TableCell>
                          <TableCell>{row.notes}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}

            <Separator />

            <DialogFooter>
              <Button variant="outline" onClick={() => setImportModalVisible(false)}>
                取消
              </Button>
              <Button
                onClick={handleImportCreate}
                disabled={importing || importRows.length === 0 || importErrors.length > 0}
              >
                导入并创建
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* 删除确认对话框 */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <p>确定要删除这条记录吗？</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={() => handleDelete(deleteTargetId)}>
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 删除模板确认对话框 */}
      <Dialog open={deleteTemplateConfirmOpen} onOpenChange={setDeleteTemplateConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除模板</DialogTitle>
          </DialogHeader>
          <p>确定要删除这个模板吗？</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTemplateConfirmOpen(false)}>
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                deleteTemplate(selectedTemplateId);
                setDeleteTemplateConfirmOpen(false);
              }}
            >
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BiochemicalTests;