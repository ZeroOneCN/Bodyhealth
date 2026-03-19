//@ts-nocheck
import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Loader2 } from 'lucide-react';
import { biochemicalAPI } from '../utils/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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

const emptyItem = () => ({ test_name: '', test_unit: '', reference_range: '' });

const normalizeItems = (items) => {
  let arr = items;
  if (typeof arr === 'string') {
    try {
      const parsed = JSON.parse(arr);
      arr = parsed;
    } catch (_) {
      arr = [];
    }
  }
  arr = Array.isArray(arr) ? arr : [];
  const cleaned = arr
    .map((it) => ({
      test_name: String(it?.test_name ?? it?.testName ?? it?.name ?? '').trim(),
      test_unit: String(it?.test_unit ?? it?.testUnit ?? it?.unit ?? '').trim(),
      reference_range: typeof (it?.reference_range ?? it?.referenceRange) === 'string'
        ? String(it?.reference_range ?? it?.referenceRange)
        : ((it?.reference_range ?? it?.referenceRange) ? String(it?.reference_range ?? it?.referenceRange) : '')
    }))
    .filter((it) => it.test_name.length > 0 && it.test_unit.length > 0);
  return cleaned.length > 0 ? cleaned : [emptyItem()];
};

const countItems = (items) => {
  let arr = items;
  if (typeof arr === 'string') {
    try {
      arr = JSON.parse(arr);
    } catch (_) {
      arr = [];
    }
  }
  arr = Array.isArray(arr) ? arr : [];
  return arr.filter((it) => String(it?.test_name ?? it?.testName ?? it?.name ?? '').trim().length > 0
    && String(it?.test_unit ?? it?.testUnit ?? it?.unit ?? '').trim().length > 0).length;
};

// Toast notification component
const Toast = ({ message, type, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColor = type === 'success' ? 'bg-green-500' : 'bg-red-500';

  return (
    <div className={`fixed top-4 right-4 z-[100] ${bgColor} text-white px-4 py-2 rounded-md shadow-lg animate-in fade-in-0 zoom-in-95`}>
      {message}
    </div>
  );
};

const AdminTemplates = () => {
  const [loading, setLoading] = useState(false);
  const [templates, setTemplates] = useState([]);
  const [unitsLoading, setUnitsLoading] = useState(false);
  const [units, setUnits] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState(null);

  // Form state
  const [formName, setFormName] = useState('');
  const [formTestType, setFormTestType] = useState('');
  const [formItems, setFormItems] = useState([emptyItem()]);
  const [formErrors, setFormErrors] = useState({});

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await biochemicalAPI.getAdminTemplates();
      setTemplates(Array.isArray(res?.templates) ? res.templates : []);
    } catch (e) {
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const loadUnits = async () => {
    setUnitsLoading(true);
    try {
      const res = await biochemicalAPI.getUnits();
      setUnits(Array.isArray(res?.units) ? res.units : []);
    } catch (e) {
      setUnits([]);
    } finally {
      setUnitsLoading(false);
    }
  };

  useEffect(() => {
    loadUnits();
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const isSkeleton = !!(editing?.id && !editing?.name && !editing?.test_type && !editing?.items);
    if (modalLoading && isSkeleton) return;
    if (editing?.id) {
      setFormName(editing?.name || '');
      setFormTestType(editing?.test_type || '');
      setFormItems(normalizeItems(editing?.items));
      setFormErrors({});
      return;
    }
    setFormName('');
    setFormTestType('');
    setFormItems([emptyItem()]);
    setFormErrors({});
  }, [modalOpen, modalLoading, editing]);

  const openCreate = () => {
    setEditing(null);
    setModalLoading(false);
    setModalOpen(true);
  };

  const openEdit = async (record) => {
    const id = record?.id;
    if (!id) {
      setEditing(record);
      setModalLoading(false);
      setModalOpen(true);
      return;
    }

    setEditing(record);
    setModalLoading(true);
    setModalOpen(true);

    try {
      const res = await biochemicalAPI.getAdminTemplate(id);
      const tmpl = res?.template || record;
      const merged = {
        ...record,
        ...tmpl,
        items: (Array.isArray(tmpl?.items) && tmpl.items.length > 0) ? tmpl.items : record?.items
      };
      setEditing(merged);
    } catch (e) {
      showToast(e?.response?.data?.error || '获取模板详情失败', 'error');
      setEditing(record);
    } finally {
      setModalLoading(false);
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formName.trim()) {
      errors.name = '请输入模板名称';
    } else if (formName.length > 100) {
      errors.name = '最多100个字符';
    }
    if (!formTestType.trim()) {
      errors.test_type = '请输入检查类型';
    } else if (formTestType.length > 100) {
      errors.test_type = '最多100个字符';
    }

    const validItems = formItems.filter((it) => it.test_name.trim().length > 0 && it.test_unit.trim().length > 0);
    if (validItems.length === 0) {
      errors.items = '请至少填写1条模板项目（项目名称+单位）';
    }

    formItems.forEach((it, idx) => {
      if (it.test_name.trim() && it.test_name.length > 100) {
        errors[`item_${idx}_name`] = '最多100个字符';
      }
      if (it.test_unit.trim() && it.test_unit.length > 20) {
        errors[`item_${idx}_unit`] = '最多20个字符';
      }
      if (it.reference_range && it.reference_range.length > 100) {
        errors[`item_${idx}_range`] = '最多100个字符';
      }
    });

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const onSubmit = async () => {
    if (!validateForm()) return;

    try {
      const payload = {
        name: String(formName || '').trim(),
        test_type: String(formTestType || '').trim(),
        items: formItems
          .map((it) => ({
            test_name: String(it?.test_name || '').trim(),
            test_unit: String(it?.test_unit || '').trim(),
            reference_range: typeof it?.reference_range === 'string' ? it.reference_range.trim() : undefined
          }))
          .filter((it) => it.test_name.length > 0 && it.test_unit.length > 0)
      };

      if (payload.items.length === 0) {
        showToast('请至少填写1条模板项目（项目名称+单位）', 'error');
        return;
      }

      if (editing?.id) {
        await biochemicalAPI.updateAdminTemplate(editing.id, payload);
        showToast('已更新');
      } else {
        await biochemicalAPI.createAdminTemplate(payload);
        showToast('已创建');
      }

      setModalOpen(false);
      setEditing(null);
      setModalLoading(false);
      await load();
    } catch (e) {
      showToast(e?.response?.data?.error || '操作失败', 'error');
    }
  };

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openDeleteConfirm = (record) => {
    setDeleteTarget(record);
    setDeleteConfirmOpen(true);
  };

  const onDelete = async () => {
    if (!deleteTarget) return;
    try {
      await biochemicalAPI.deleteAdminTemplate(deleteTarget.id);
      showToast('已删除');
      await load();
    } catch (e) {
      showToast('删除失败', 'error');
    } finally {
      setDeleteConfirmOpen(false);
      setDeleteTarget(null);
    }
  };

  const addItem = () => {
    setFormItems([...formItems, emptyItem()]);
  };

  const removeItem = (index) => {
    if (formItems.length > 1) {
      const newItems = formItems.filter((_, i) => i !== index);
      setFormItems(newItems);
    }
  };

  const updateItem = (index, field, value) => {
    const newItems = [...formItems];
    newItems[index] = { ...newItems[index], [field]: value };
    setFormItems(newItems);
  };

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
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>公用模板管理</CardTitle>
            <CardDescription>仅管理员可见</CardDescription>
          </div>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4 mr-2" />
            新建公用模板
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-20">ID</TableHead>
                    <TableHead>模板名称</TableHead>
                    <TableHead className="w-44">检查类型</TableHead>
                    <TableHead className="w-24">项目数</TableHead>
                    <TableHead className="w-44">更新时间</TableHead>
                    <TableHead className="w-44">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {templates.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                        暂无数据
                      </TableCell>
                    </TableRow>
                  ) : (
                    templates.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>{r.id}</TableCell>
                        <TableCell className="max-w-xs truncate">{r.name}</TableCell>
                        <TableCell className="max-w-44 truncate">{r.test_type}</TableCell>
                        <TableCell>{countItems(r?.items)}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {r.updated_at ? String(r.updated_at).replace('T', ' ').slice(0, 19) : '-'}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                              编辑
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => openDeleteConfirm(r)}>
                              删除
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={modalOpen} onOpenChange={(open) => {
        if (!open) {
          setModalOpen(false);
          setEditing(null);
          setModalLoading(false);
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? '编辑公用模板' : '新建公用模板'}</DialogTitle>
          </DialogHeader>

          {modalLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 space-y-2">
                  <Label htmlFor="name" required>模板名称</Label>
                  <Input
                    id="name"
                    placeholder="例如：肝功能/血脂/肾功能"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                  />
                  {formErrors.name && (
                    <p className="text-sm text-destructive">{formErrors.name}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="test_type" required>检查类型</Label>
                  <Input
                    id="test_type"
                    placeholder="例如：生化检查"
                    value={formTestType}
                    onChange={(e) => setFormTestType(e.target.value)}
                  />
                  {formErrors.test_type && (
                    <p className="text-sm text-destructive">{formErrors.test_type}</p>
                  )}
                </div>
              </div>

              {/* Items Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-base font-semibold">模板项目</Label>
                  <Button type="button" variant="outline" size="sm" onClick={addItem}>
                    添加一行
                  </Button>
                </div>

                {formErrors.items && (
                  <p className="text-sm text-destructive">{formErrors.items}</p>
                )}

                <div className="space-y-3">
                  {formItems.map((item, index) => (
                    <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                      <div className="md:col-span-5 space-y-1">
                        <Input
                          placeholder="项目名称"
                          value={item.test_name}
                          onChange={(e) => updateItem(index, 'test_name', e.target.value)}
                        />
                        {formErrors[`item_${index}_name`] && (
                          <p className="text-xs text-destructive">{formErrors[`item_${index}_name`]}</p>
                        )}
                      </div>
                      <div className="md:col-span-3 space-y-1">
                        <Select
                          value={item.test_unit}
                          onValueChange={(value) => updateItem(index, 'test_unit', value)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="单位" />
                          </SelectTrigger>
                          <SelectContent>
                            {units.map((u) => (
                              <SelectItem
                                key={u.id ?? u.unit_code ?? u.unit_label}
                                value={u.unit_label}
                              >
                                {u.unit_label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {formErrors[`item_${index}_unit`] && (
                          <p className="text-xs text-destructive">{formErrors[`item_${index}_unit`]}</p>
                        )}
                      </div>
                      <div className="md:col-span-3 space-y-1">
                        <Input
                          placeholder="参考范围（可选）"
                          value={item.reference_range || ''}
                          onChange={(e) => updateItem(index, 'reference_range', e.target.value)}
                        />
                        {formErrors[`item_${index}_range`] && (
                          <p className="text-xs text-destructive">{formErrors[`item_${index}_range`]}</p>
                        )}
                      </div>
                      <div className="md:col-span-1 flex items-center">
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          onClick={() => removeItem(index)}
                          disabled={formItems.length <= 1}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setModalOpen(false);
                setEditing(null);
                setModalLoading(false);
              }}
            >
              取消
            </Button>
            <Button onClick={onSubmit} disabled={modalLoading}>
              {modalLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editing ? '保存' : '创建'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">确认删除该公用模板？此操作不可撤销。</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmOpen(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={onDelete}>
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AdminTemplates;