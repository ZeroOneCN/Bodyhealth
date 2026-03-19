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
import { LoadingSpinner } from '@/components/common';
import {
  Plus,
  Edit,
  Trash2,
  Search,
  Coffee,
  X,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import dayjs from 'dayjs';
import { mealAPI, aiAPI } from '../utils/api';

const MealRecords = () => {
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
    mealType: '',
  });
  const [stats, setStats] = useState(null);
  const [dailyMeals, setDailyMeals] = useState(null);

  // 表单状态
  const [formData, setFormData] = useState({
    mealDate: dayjs().format('YYYY-MM-DD'),
    mealType: '',
    foodName: '',
    calories: '',
    protein: '',
    carbohydrates: '',
    fat: '',
    notes: '',
  });
  const [formErrors, setFormErrors] = useState({});

  // 用餐类型选项
  const mealTypeOptions = [
    { value: 'breakfast', label: '早餐', color: 'bg-orange-100 text-orange-800 border-orange-200' },
    { value: 'lunch', label: '午餐', color: 'bg-green-100 text-green-800 border-green-200' },
    { value: 'dinner', label: '晚餐', color: 'bg-blue-100 text-blue-800 border-blue-200' },
    { value: 'snack', label: '零食', color: 'bg-purple-100 text-purple-800 border-purple-200' },
  ];

  const mealTypeColors = {
    breakfast: 'bg-orange-100 text-orange-800 border-orange-200',
    lunch: 'bg-green-100 text-green-800 border-green-200',
    dinner: 'bg-blue-100 text-blue-800 border-blue-200',
    snack: 'bg-purple-100 text-purple-800 border-purple-200',
  };

  const mealTypeLabels = {
    breakfast: '早餐',
    lunch: '午餐',
    dinner: '晚餐',
    snack: '零食',
  };

  // 显示提示消息
  const showMessage = (msg, type = 'success') => {
    const variant = type === 'error' ? 'destructive' : 'default';
    toast({
      title: type === 'success' ? '成功' : type === 'error' ? '错误' : '警告',
      description: msg,
      variant,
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

      if (filters.mealType) {
        params.mealType = filters.mealType;
      }

      const response = await mealAPI.getList(params);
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
      const response = await mealAPI.getStats(30); // 最近30天
      setStats(response);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  }, []);

  // 加载今日用餐记录
  const loadDailyMeals = useCallback(async () => {
    try {
      const today = dayjs().format('YYYY-MM-DD');
      const response = await mealAPI.getDailyMeals(today);
      setDailyMeals(response);
    } catch (error) {
      console.error('Failed to load daily meals:', error);
    }
  }, []);

  useEffect(() => {
    loadRecords();
    loadStats();
    loadDailyMeals();
  }, [loadRecords, loadStats, loadDailyMeals]);

  // 处理分页变化
  const handlePageChange = (newPage) => {
    loadRecords(newPage, pagination.pageSize);
  };

  const handlePageSizeChange = (newSize) => {
    loadRecords(1, newSize);
  };

  // 处理搜索
  const handleSearch = () => {
    loadRecords(1, pagination.pageSize);
  };

  // 重置搜索
  const handleReset = () => {
    setFilters({ startDate: '', endDate: '', mealType: '' });
  };

  // 打开新增/编辑模态框
  const openModal = (record = null) => {
    setEditingRecord(record);
    setModalVisible(true);
    if (record) {
      setFormData({
        mealDate: dayjs(record.mealDate).format('YYYY-MM-DD'),
        mealType: record.mealType || '',
        foodName: record.foodName || '',
        calories: record.calories?.toString() || '',
        protein: record.protein?.toString() || '',
        carbohydrates: record.carbohydrates?.toString() || '',
        fat: record.fat?.toString() || '',
        notes: record.notes || '',
      });
    } else {
      setFormData({
        mealDate: dayjs().format('YYYY-MM-DD'),
        mealType: '',
        foodName: '',
        calories: '',
        protein: '',
        carbohydrates: '',
        fat: '',
        notes: '',
      });
    }
    setFormErrors({});
  };

  // 关闭模态框
  const closeModal = () => {
    setModalVisible(false);
    setEditingRecord(null);
    setFormData({
      mealDate: dayjs().format('YYYY-MM-DD'),
      mealType: '',
      foodName: '',
      calories: '',
      protein: '',
      carbohydrates: '',
      fat: '',
      notes: '',
    });
    setFormErrors({});
  };

  // 验证表单
  const validateForm = () => {
    const errors = {};
    if (!formData.mealDate) {
      errors.mealDate = '请选择用餐日期！';
    }
    if (!formData.mealType) {
      errors.mealType = '请选择用餐类型！';
    }
    if (!formData.foodName || !formData.foodName.trim()) {
      errors.foodName = '请输入食物名称！';
    }
    if (formData.calories && !/^\d+(\.\d{1,2})?$/.test(formData.calories)) {
      errors.calories = '请输入有效的热量值！';
    }
    if (formData.protein && !/^\d+(\.\d{1,2})?$/.test(formData.protein)) {
      errors.protein = '请输入有效的蛋白质含量！';
    }
    if (formData.carbohydrates && !/^\d+(\.\d{1,2})?$/.test(formData.carbohydrates)) {
      errors.carbohydrates = '请输入有效的碳水化合物含量！';
    }
    if (formData.fat && !/^\d+(\.\d{1,2})?$/.test(formData.fat)) {
      errors.fat = '请输入有效的脂肪含量！';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // 保存记录
  const handleSave = async () => {
    if (!validateForm()) {
      return;
    }

    try {
      const data = {
        mealDate: formData.mealDate,
        mealType: formData.mealType,
        foodName: formData.foodName.trim(),
        calories: formData.calories ? parseFloat(formData.calories) : null,
        protein: formData.protein ? parseFloat(formData.protein) : null,
        carbohydrates: formData.carbohydrates ? parseFloat(formData.carbohydrates) : null,
        fat: formData.fat ? parseFloat(formData.fat) : null,
        notes: formData.notes?.trim() || null,
      };

      if (editingRecord) {
        await mealAPI.update(editingRecord.id, data);
        showMessage('更新成功！');
      } else {
        await mealAPI.create(data);
        showMessage('添加成功！');
      }

      closeModal();
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
      loadDailyMeals();
    } catch (error) {
      console.error('Failed to save record:', error);
      showMessage('保存失败，请重试！', 'error');
    }
  };

  // 打开删除确认
  const openDeleteConfirm = (record) => {
    setRecordToDelete(record);
    setDeleteConfirmVisible(true);
  };

  // 删除记录
  const handleDelete = async () => {
    if (!recordToDelete) return;

    try {
      await mealAPI.delete(recordToDelete.id);
      showMessage('删除成功！');
      setDeleteConfirmVisible(false);
      setRecordToDelete(null);
      loadRecords(pagination.current, pagination.pageSize);
      loadStats();
      loadDailyMeals();
    } catch (error) {
      console.error('Failed to delete record:', error);
      showMessage('删除失败，请重试！', 'error');
    }
  };

  // AI 营养分析
  const handleAIAnalyze = async () => {
    const name = formData.foodName;
    if (!name || !String(name).trim()) {
      showMessage('请先输入食物名称', 'warning');
      return;
    }
    try {
      const res = await aiAPI.analyzeNutrition({ food_name: String(name).trim() });
      const n = res?.nutrition || res;
      const patch = {};
      const toNum = (v) => {
        if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
        if (typeof v === 'string') {
          const num = parseFloat(v.replace(/[^0-9.]/g, ''));
          return Number.isFinite(num) ? num : undefined;
        }
        return undefined;
      };
      const cal = toNum(n?.calories);
      if (cal !== undefined) patch.calories = cal.toString();
      const pro = toNum(n?.protein);
      if (pro !== undefined) patch.protein = pro.toString();
      const carbs = toNum(n?.carbohydrates);
      if (carbs !== undefined) patch.carbohydrates = carbs.toString();
      const fat = toNum(n?.fat);
      if (fat !== undefined) patch.fat = fat.toString();

      if (Object.keys(patch).length > 0) {
        setFormData(prev => ({ ...prev, ...patch }));
        showMessage('AI已填充营养信息');
      } else {
        showMessage('AI未返回可用营养数据', 'warning');
      }
    } catch (err) {
      console.error(err);
      showMessage('AI营养分析失败', 'error');
    }
  };

  // 渲染用餐类型分布
  const renderMealTypeDistribution = () => {
    if (!stats?.mealTypeDistribution) return null;

    return (
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(stats.mealTypeDistribution).map(([type, count]) => (
          <div key={type} className="flex justify-between items-center">
            <Badge className={mealTypeColors[type]}>
              {mealTypeLabels[type]}
            </Badge>
            <span className="text-sm text-gray-600">{count}次</span>
          </div>
        ))}
      </div>
    );
  };

  // 渲染今日用餐
  const renderDailyMeals = () => {
    if (!dailyMeals?.meals) return null;

    return Object.entries(dailyMeals.meals).map(([type, meals]) => {
      const typeOption = mealTypeOptions.find(opt => opt.value === type);
      if (!meals || meals.length === 0) return null;

      return (
        <div key={type} className="col-span-12 sm:col-span-6">
          <Badge className={`${typeOption?.color} mb-1`}>
            {typeOption?.label}
          </Badge>
          {meals.map((meal, index) => (
            <div key={index} className="ml-2 mb-0.5">
              <span>{meal.foodName}</span>
              {meal.calories && (
                <span className="text-gray-500 ml-1">- {meal.calories} kcal</span>
              )}
            </div>
          ))}
        </div>
      );
    });
  };

  // 计算分页范围
  const getPaginationRange = () => {
    const { current, pageSize, total } = pagination;
    const start = (current - 1) * pageSize + 1;
    const end = Math.min(current * pageSize, total);
    return { start, end };
  };

  // 计算总页数
  const totalPages = Math.ceil(pagination.total / pagination.pageSize);

  return (
    <div className="p-4">
      {/* 页面标题 */}
      <h2 className="text-2xl font-bold mb-4 flex items-center">
        <Coffee className="mr-2 h-6 w-6" />
        用餐记录
      </h2>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Card className="h-28">
          <CardContent className="p-3 flex flex-col justify-center h-full">
            <p className="text-sm text-gray-500 mb-1">总记录数</p>
            <p className="text-2xl font-bold text-blue-500">
              {stats?.totalRecords || 0}
              <span className="text-sm font-normal ml-1">条</span>
            </p>
          </CardContent>
        </Card>
        <Card className="h-28">
          <CardContent className="p-3 flex flex-col justify-center h-full">
            <p className="text-sm text-gray-500 mb-1">日均摄入热量</p>
            <p className="text-2xl font-bold text-green-500">
              {stats?.avgCaloriesPerDay ? parseFloat(stats.avgCaloriesPerDay).toFixed(0) : 0}
              <span className="text-sm font-normal ml-1">kcal</span>
            </p>
          </CardContent>
        </Card>
        <Card className="h-28">
          <CardContent className="p-3 flex flex-col justify-center h-full">
            <p className="text-sm text-gray-500 mb-1">总热量</p>
            <p className="text-2xl font-bold text-orange-500">
              {stats?.totalCalories || 0}
              <span className="text-sm font-normal ml-1">kcal</span>
            </p>
          </CardContent>
        </Card>
        <Card className="h-28">
          <CardContent className="p-3 flex flex-col justify-between h-full">
            <p className="text-sm font-semibold text-gray-700">用餐类型分布</p>
            {renderMealTypeDistribution()}
          </CardContent>
        </Card>
      </div>

      {/* 今日用餐 */}
      {dailyMeals && (
        <Card className="mb-4">
          <CardHeader className="p-3">
            <CardTitle className="text-base">今日用餐</CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-3">
              <div className="lg:col-span-3 grid grid-cols-12 gap-3">
                {renderDailyMeals()}
              </div>
              <div className="lg:col-span-1">
                <p className="text-sm text-gray-500 mb-1">今日总热量</p>
                <p className="text-xl font-bold text-blue-500">
                  {dailyMeals.totalCalories || 0}
                  <span className="text-sm font-normal ml-1">kcal</span>
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 搜索和操作栏 */}
      <Card className="mb-3">
        <CardContent className="p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="lg:col-span-1">
              <Label className="text-sm text-gray-500 mb-1 block">开始日期</Label>
              <Input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
                className="w-full"
              />
            </div>
            <div className="lg:col-span-1">
              <Label className="text-sm text-gray-500 mb-1 block">结束日期</Label>
              <Input
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
                className="w-full"
              />
            </div>
            <div className="lg:col-span-1">
              <Label className="text-sm text-gray-500 mb-1 block">用餐类型</Label>
              <Select
                value={filters.mealType || undefined}
                onValueChange={(value) => setFilters({ ...filters, mealType: value || '' })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="选择用餐类型" />
                </SelectTrigger>
                <SelectContent>
                  {mealTypeOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="lg:col-span-1 flex gap-2">
              <Button onClick={handleSearch} className="flex items-center gap-1">
                <Search className="h-4 w-4" />
                搜索
              </Button>
              <Button variant="outline" onClick={handleReset} className="flex items-center gap-1">
                <RefreshCw className="h-4 w-4" />
                重置
              </Button>
            </div>
            <div className="lg:col-span-1 flex justify-end">
              <Button onClick={() => openModal()} className="flex items-center gap-1">
                <Plus className="h-4 w-4" />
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
                  <TableHead>用餐日期</TableHead>
                  <TableHead>用餐类型</TableHead>
                  <TableHead>食物名称</TableHead>
                  <TableHead>热量 (kcal)</TableHead>
                  <TableHead>蛋白质 (g)</TableHead>
                  <TableHead>碳水化合物 (g)</TableHead>
                  <TableHead>脂肪 (g)</TableHead>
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
                    <TableCell colSpan={9} className="text-center py-8 text-gray-500">
                      暂无数据
                    </TableCell>
                  </TableRow>
                ) : (
                  records.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>{dayjs(record.mealDate).format('YYYY-MM-DD')}</TableCell>
                      <TableCell>
                        {record.mealType ? (
                          <Badge className={mealTypeColors[record.mealType]}>
                            {mealTypeLabels[record.mealType]}
                          </Badge>
                        ) : '-'}
                      </TableCell>
                      <TableCell>{record.foodName}</TableCell>
                      <TableCell>{record.calories ? `${record.calories} kcal` : '-'}</TableCell>
                      <TableCell>{record.protein ? `${record.protein} g` : '-'}</TableCell>
                      <TableCell>{record.carbohydrates ? `${record.carbohydrates} g` : '-'}</TableCell>
                      <TableCell>{record.fat ? `${record.fat} g` : '-'}</TableCell>
                      <TableCell className="max-w-xs truncate">
                        {typeof record.notes === 'string' ? record.notes : ''}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openModal(record)}
                            className="p-1 h-8 w-8"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openDeleteConfirm(record)}
                            className="p-1 h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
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
            <div className="flex flex-col sm:flex-row items-center justify-between p-4 border-t gap-3">
              <div className="text-sm text-gray-500">
                第 {getPaginationRange().start}-{getPaginationRange().end} 条，共 {pagination.total} 条
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">每页</span>
                <Select
                  value={pagination.pageSize.toString()}
                  onValueChange={(value) => handlePageSizeChange(parseInt(value))}
                >
                  <SelectTrigger className="w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectContent>
                </Select>
                <span className="text-sm text-gray-500">条</span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(1)}
                  disabled={pagination.current === 1}
                  className="px-2"
                >
                  首页
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.current - 1)}
                  disabled={pagination.current === 1}
                  className="px-2"
                >
                  上一页
                </Button>
                <span className="px-3 text-sm">
                  {pagination.current} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(pagination.current + 1)}
                  disabled={pagination.current >= totalPages}
                  className="px-2"
                >
                  下一页
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handlePageChange(totalPages)}
                  disabled={pagination.current >= totalPages}
                  className="px-2"
                >
                  末页
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 新增/编辑模态框 */}
      <Dialog open={modalVisible} onOpenChange={setModalVisible}>
        <DialogContent className="sm:max-w-[700px]">
          <DialogHeader>
            <DialogTitle>
              {editingRecord ? '编辑用餐记录' : '添加用餐记录'}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="mealDate" required>
                  用餐日期
                </Label>
                <Input
                  id="mealDate"
                  type="date"
                  value={formData.mealDate}
                  onChange={(e) => setFormData({ ...formData, mealDate: e.target.value })}
                />
                {formErrors.mealDate && (
                  <p className="text-sm text-red-500">{formErrors.mealDate}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="mealType" required>
                  用餐类型
                </Label>
                <Select
                  value={formData.mealType || undefined}
                  onValueChange={(value) => setFormData({ ...formData, mealType: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="请选择用餐类型" />
                  </SelectTrigger>
                  <SelectContent>
                    {mealTypeOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {formErrors.mealType && (
                  <p className="text-sm text-red-500">{formErrors.mealType}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="foodName" required>
                食物名称
              </Label>
              <div className="flex gap-2">
                <Input
                  id="foodName"
                  placeholder="请输入食物名称"
                  value={formData.foodName}
                  onChange={(e) => setFormData({ ...formData, foodName: e.target.value })}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleAIAnalyze}
                  className="flex items-center gap-1 whitespace-nowrap"
                >
                  <Sparkles className="h-4 w-4" />
                  AI热量助手
                </Button>
              </div>
              {formErrors.foodName && (
                <p className="text-sm text-red-500">{formErrors.foodName}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="calories">热量 (kcal)</Label>
                <Input
                  id="calories"
                  placeholder="请输入热量"
                  value={formData.calories}
                  onChange={(e) => setFormData({ ...formData, calories: e.target.value })}
                />
                {formErrors.calories && (
                  <p className="text-sm text-red-500">{formErrors.calories}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="protein">蛋白质 (g)</Label>
                <Input
                  id="protein"
                  placeholder="请输入蛋白质含量"
                  value={formData.protein}
                  onChange={(e) => setFormData({ ...formData, protein: e.target.value })}
                />
                {formErrors.protein && (
                  <p className="text-sm text-red-500">{formErrors.protein}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="carbohydrates">碳水化合物 (g)</Label>
                <Input
                  id="carbohydrates"
                  placeholder="请输入碳水化合物含量"
                  value={formData.carbohydrates}
                  onChange={(e) => setFormData({ ...formData, carbohydrates: e.target.value })}
                />
                {formErrors.carbohydrates && (
                  <p className="text-sm text-red-500">{formErrors.carbohydrates}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="fat">脂肪 (g)</Label>
                <Input
                  id="fat"
                  placeholder="请输入脂肪含量"
                  value={formData.fat}
                  onChange={(e) => setFormData({ ...formData, fat: e.target.value })}
                />
                {formErrors.fat && (
                  <p className="text-sm text-red-500">{formErrors.fat}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">备注</Label>
              <textarea
                id="notes"
                placeholder="请输入备注信息"
                rows={3}
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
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

      {/* 删除确认模态框 */}
      <Dialog open={deleteConfirmVisible} onOpenChange={setDeleteConfirmVisible}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p>确定要删除这条记录吗？此操作无法撤销。</p>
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

export default MealRecords;