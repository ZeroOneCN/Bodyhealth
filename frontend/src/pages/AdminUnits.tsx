// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Plus, Trash2, AlertCircle, X } from 'lucide-react';
import { biochemicalAPI } from '../utils/api';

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

const AdminUnits = () => {
  const [loading, setLoading] = useState(false);
  const [units, setUnits] = useState([]);
  const [unitLabel, setUnitLabel] = useState('');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  
  // Toast 状态
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await biochemicalAPI.getAdminUnits();
      setUnits(Array.isArray(res?.units) ? res.units : []);
    } catch (e) {
      showToast('加载单位列表失败', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onCreate = async () => {
    const label = String(unitLabel || '').trim();
    if (!label) {
      showToast('请输入单位', 'error');
      return;
    }
    if (label.length > 50) {
      showToast('最多50个字符', 'error');
      return;
    }
    try {
      await biochemicalAPI.createUnit({ unit_code: label, unit_label: label, is_enabled: true });
      showToast('单位已添加', 'success');
      setUnitLabel('');
      await load();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      showToast(backendMsg || '添加单位失败', 'error');
    }
  };

  const onToggleEnabled = async (record, enabled) => {
    try {
      await biochemicalAPI.updateAdminUnit(record.id, { is_enabled: enabled });
      await load();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      showToast(backendMsg || '更新失败', 'error');
    }
  };

  const openDeleteModal = (record) => {
    setDeleteTarget(record);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteTarget?.id) return;
    setDeleteSubmitting(true);
    try {
      await biochemicalAPI.deleteUnit(deleteTarget.id);
      showToast('单位已删除', 'success');
      setDeleteModalOpen(false);
      setDeleteTarget(null);
      await load();
    } catch (e) {
      const backendMsg = e?.response?.data?.error || e?.response?.data?.message;
      showToast(backendMsg || '删除失败', 'error');
    } finally {
      setDeleteSubmitting(false);
    }
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: '80px' },
    { title: '单位', dataIndex: 'unit_label' },
    {
      title: '启用',
      dataIndex: 'is_enabled',
      width: '120px',
      render: (v, r, index) => (
        <Switch checked={!!v} onCheckedChange={(checked) => onToggleEnabled(r, checked)} />
      )
    },
    {
      title: '操作',
      key: 'action',
      width: '120px',
      render: (_, record) => (
        <Button
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={() => openDeleteModal(record)}
        >
          <Trash2 className="h-4 w-4 mr-1" />
          删除
        </Button>
      )
    }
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
          <CardTitle>单位库管理</CardTitle>
          <CardDescription>前台下拉选择将同步这里启用的单位</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 添加表单 */}
          <div className="flex flex-col gap-4">
            <div className="flex items-end gap-2">
              <div className="flex-1 max-w-xs">
                <Label htmlFor="unitLabel" required>单位名称</Label>
                <Input
                  id="unitLabel"
                  placeholder="如：μmol/L"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && onCreate()}
                  maxLength={50}
                />
              </div>
              <Button onClick={onCreate}>
                <Plus className="h-4 w-4 mr-2" />
                添加
              </Button>
            </div>
          </div>

          <Separator className="my-4" />

          {/* 表格 */}
          <div className="w-full overflow-auto">
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    {columns.map((col, index) => (
                      <TableHead key={index} style={{ width: col.width }} className="whitespace-nowrap">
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
                  ) : units.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={columns.length} className="text-center py-8 text-muted-foreground">
                        暂无数据
                      </TableCell>
                    </TableRow>
                  ) : (
                    units.map((record, rowIndex) => (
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
          </div>
        </CardContent>
      </Card>

      {/* 删除确认弹窗 */}
      <Dialog open={deleteModalOpen} onOpenChange={(open) => {
        setDeleteModalOpen(open);
        if (!open) setDeleteTarget(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
            <DialogDescription>
              确定删除该单位吗？此操作不可撤销。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteModalOpen(false)}
            >
              取消
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleteSubmitting}
            >
              {deleteSubmitting ? '删除中...' : '确定删除'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AdminUnits;