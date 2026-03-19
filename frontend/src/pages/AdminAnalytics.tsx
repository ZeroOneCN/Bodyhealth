// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';
import dayjs from 'dayjs';
import { adminAnalyticsAPI } from '../utils/api';
import { StatCard, LoadingSpinner } from '@/components/common';

const featureLabelMap = {
  health_records: '健康记录',
  sleep_records: '睡眠记录',
  meal_records: '饮食记录',
  biochemical_tests: '生化检查',
  ai_analyses: 'AI分析'
};

const AdminAnalytics = () => {
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState({
    users: 0,
    health_records: 0,
    sleep_records: 0,
    meal_records: 0,
    biochemical_tests: 0,
    ai_analyses: 0
  });
  const [topFeature, setTopFeature] = useState({ key: 'health_records', count: 0 });
  const [users, setUsers] = useState([]);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const res = await adminAnalyticsAPI.getUsage();
      setSummary(res?.summary || summary);
      setTopFeature(res?.top_feature || topFeature);
      setUsers(Array.isArray(res?.users) ? res.users : []);
    } catch (e) {
      console.error('加载分析数据失败', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="text-lg">用户使用分析</CardTitle>
        <p className="text-sm text-muted-foreground">统计各功能使用次数与用户使用情况</p>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* 统计卡片网格 */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard title="注册用户" value={summary.users} />
          <StatCard title="健康记录" value={summary.health_records} />
          <StatCard title="睡眠记录" value={summary.sleep_records} />
          <StatCard title="饮食记录" value={summary.meal_records} />
          <StatCard title="生化检查" value={summary.biochemical_tests} />
          <StatCard title="AI分析" value={summary.ai_analyses} />
          <Card className="h-[120px]">
            <CardContent className="h-full flex flex-col justify-center p-4">
              <p className="text-sm text-muted-foreground mb-2">使用最多功能</p>
              <Badge variant="secondary" className="w-fit">
                {featureLabelMap[topFeature.key] || topFeature.key}
              </Badge>
            </CardContent>
          </Card>
        </div>

        {/* 用户表格 */}
        <Card>
          <CardContent className="p-0">
            {loading ? (
              <LoadingSpinner className="py-12" />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[80px]">ID</TableHead>
                      <TableHead className="w-[120px]">用户名</TableHead>
                      <TableHead className="w-[120px]">姓名</TableHead>
                      <TableHead className="w-[180px]">邮箱</TableHead>
                      <TableHead className="w-[140px]">手机号</TableHead>
                      <TableHead className="w-[90px]">健康</TableHead>
                      <TableHead className="w-[90px]">睡眠</TableHead>
                      <TableHead className="w-[90px]">饮食</TableHead>
                      <TableHead className="w-[90px]">生化</TableHead>
                      <TableHead className="w-[90px]">AI</TableHead>
                      <TableHead className="w-[150px]">注册时间</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={11} className="text-center text-muted-foreground py-8">
                          暂无数据
                        </TableCell>
                      </TableRow>
                    ) : (
                      users.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell className="font-medium">{user.id}</TableCell>
                          <TableCell className="truncate max-w-[120px]">{user.username || '-'}</TableCell>
                          <TableCell className="truncate max-w-[120px]">{user.name || '-'}</TableCell>
                          <TableCell className="truncate max-w-[180px]">{user.email || '-'}</TableCell>
                          <TableCell>{user.phone || '-'}</TableCell>
                          <TableCell>{user.health_records || 0}</TableCell>
                          <TableCell>{user.sleep_records || 0}</TableCell>
                          <TableCell>{user.meal_records || 0}</TableCell>
                          <TableCell>{user.biochemical_tests || 0}</TableCell>
                          <TableCell>{user.ai_analyses || 0}</TableCell>
                          <TableCell>
                            {user.created_at ? dayjs(user.created_at).format('YYYY-MM-DD') : '-'}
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
      </CardContent>
    </Card>
  );
};

export default AdminAnalytics;