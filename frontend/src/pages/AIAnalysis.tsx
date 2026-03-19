// @ts-nocheck
import React, { useState, useEffect, useCallback } from 'react';
import {
  Bot,
  Lightbulb,
  AlertTriangle,
  CheckCircle,
  History,
  LineChart,
  Heart,
  Calendar,
  ChevronDown,
  Loader2
} from 'lucide-react';
import dayjs from 'dayjs';
import { aiAPI, biochemicalAPI, healthAPI, sleepAPI, mealAPI } from '../utils/api';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { StatCard, EmptyState, LoadingSpinner } from '@/components/common';

const AIAnalysis = () => {
  const { toast } = useToast();
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [selectedAnalysis, setSelectedAnalysis] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [analysisType, setAnalysisType] = useState('all');
  const [testDate, setTestDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [testTypes, setTestTypes] = useState([]);
  const [testsLoading, setTestsLoading] = useState(false);
  const [selectedTestTypes, setSelectedTestTypes] = useState([]);
  const [selectedSources, setSelectedSources] = useState(['health', 'sleep', 'meal', 'biochemical']);
  const [dailyCounts, setDailyCounts] = useState({
    health: 0,
    sleep: 0,
    meal: 0,
    biochemical: 0
  });
  const [statistics, setStatistics] = useState({
    totalAnalyses: 0,
    healthScore: 0,
    riskCount: 0,
    suggestionCount: 0
  });

  // 显示 toast 消息
  const showMessage = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    toast({
      title: type === 'success' ? '成功' : type === 'error' ? '错误' : type === 'warning' ? '警告' : '提示',
      description: message,
      variant: type === 'error' ? 'destructive' : 'default',
    });
  };

  // 获取AI分析列表
  const fetchAnalyses = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        startDate: dateRange.start || undefined,
        endDate: dateRange.end || undefined,
        type: analysisType !== 'all' ? analysisType : undefined
      };

      const response = await aiAPI.getAnalyses(params);
      const list = response.data.analyses || [];
      setAnalyses(list);

      // 更新统计信息
      const latestAnalysis = list[0];
      setStatistics({
        totalAnalyses: list.length,
        healthScore: latestAnalysis ? latestAnalysis.healthScore : 0,
        riskCount: list.reduce((sum, a) => sum + (a.risks ? a.risks.length : 0), 0),
        suggestionCount: list.reduce((sum, a) => sum + (a.suggestions ? a.suggestions.length : 0), 0)
      });
      return list;
    } catch (error) {
      showMessage('获取AI分析记录失败', 'error');
      return [];
    } finally {
      setLoading(false);
    }
  }, [dateRange, analysisType]);

  useEffect(() => {
    fetchAnalyses();
  }, [fetchAnalyses]);

  const fetchDailyData = useCallback(async () => {
    if (!testDate) {
      setTestTypes([]);
      setSelectedTestTypes([]);
      setDailyCounts({
        health: 0,
        sleep: 0,
        meal: 0,
        biochemical: 0
      });
      return;
    }
    setTestsLoading(true);
    try {
      const day = testDate;
      const [healthRes, sleepRes, mealRes, bioRes] = await Promise.all([
        healthAPI.getList({ page: 1, limit: 100, startDate: day, endDate: day }),
        sleepAPI.getList({ page: 1, limit: 100, startDate: day, endDate: day }),
        mealAPI.getList({ page: 1, limit: 100, startDate: day, endDate: day }),
        biochemicalAPI.getRecords({ page: 1, limit: 100, startDate: day, endDate: day })
      ]);
      const records = bioRes?.records || [];
      const typeMap = records.reduce((acc, item) => {
        const key = item.testType || item.testName || '未知类型';
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {});
      const types = Object.keys(typeMap).map((key) => ({
        type: key,
        count: typeMap[key]
      }));
      setTestTypes(types);
      setSelectedTestTypes((prev) => prev.filter((t) => types.some((item) => item.type === t)));
      setDailyCounts({
        health: healthRes?.records?.length || 0,
        sleep: sleepRes?.records?.length || 0,
        meal: mealRes?.records?.length || 0,
        biochemical: records.length
      });
    } catch (error) {
      console.error('获取当日数据失败:', error);
      // 当天没有数据时，不显示错误提示，只设置空数据
      setTestTypes([]);
      setDailyCounts({
        health: 0,
        sleep: 0,
        meal: 0,
        biochemical: 0
      });
    } finally {
      setTestsLoading(false);
    }
  }, [testDate]);

  useEffect(() => {
    fetchDailyData();
  }, [fetchDailyData]);

  const pollForNewAnalysis = async (previousIds) => {
    for (let i = 0; i < 5; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const refreshed = await fetchAnalyses();
      if (refreshed.some((a) => !previousIds.has(a.id))) {
        return true;
      }
    }
    return false;
  };

  const triggerAnalysis = async (payload, successText) => {
    setGenerating(true);
    const previousIds = new Set(analyses.map((a) => a.id));
    let hasError = false;
    try {
      await aiAPI.generateAnalysis(payload);
      showMessage(successText, 'success');
    } catch (error) {
      hasError = true;
    } finally {
      const refreshed = await fetchAnalyses();
      let hasNew = refreshed.some((a) => !previousIds.has(a.id));
      if (!hasNew) {
        hasNew = await pollForNewAnalysis(previousIds);
      }
      if (hasError) {
        if (hasNew) {
          showMessage('分析已生成，已自动刷新', 'success');
        } else {
          showMessage('生成AI分析失败', 'error');
        }
      }
      setGenerating(false);
    }
  };

  // 生成新的AI分析
  const generateAnalysis = async () => {
    await triggerAnalysis({}, 'AI分析生成成功');
  };

  const generateSelectedAnalysis = async () => {
    if (!testDate) {
      showMessage('请选择检查日期', 'warning');
      return;
    }
    if (selectedSources.length === 0) {
      showMessage('请勾选需要分析的数据类型', 'warning');
      return;
    }
    if (selectedSources.includes('biochemical') && selectedTestTypes.length === 0) {
      showMessage('请勾选需要分析的生化检查类型', 'warning');
      return;
    }
    const day = testDate;
    await triggerAnalysis(
      {
        analysisType: 'custom',
        startDate: day,
        endDate: day,
        testTypes: selectedSources.includes('biochemical') ? selectedTestTypes : [],
        includeHealth: selectedSources.includes('health'),
        includeSleep: selectedSources.includes('sleep'),
        includeMeal: selectedSources.includes('meal'),
        includeBiochemical: selectedSources.includes('biochemical')
      },
      '指定检查类型分析生成成功'
    );
  };

  // 显示分析详情
  const showAnalysisDetail = (analysis) => {
    setSelectedAnalysis(analysis);
    setModalVisible(true);
  };

  // 获取健康评分颜色
  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-500';
    if (score >= 60) return 'text-yellow-500';
    return 'text-red-500';
  };

  const getScoreBgColor = (score) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  // 获取分析类型标签
  const getTypeBadge = (type) => {
    const typeMap = {
      daily: { variant: 'default', text: '每日分析' },
      weekly: { variant: 'success', text: '每周分析' },
      monthly: { variant: 'secondary', text: '每月分析' },
      custom: { variant: 'warning', text: '自定义分析' }
    };
    const config = typeMap[type] || { variant: 'outline', text: '其他' };
    return <Badge variant={config.variant}>{config.text}</Badge>;
  };

  // 渲染风险项目
  const renderRisks = (risks) => {
    if (!risks || risks.length === 0) {
      return <span className="text-muted-foreground">暂无风险提示</span>;
    }

    return (
      <div className="flex flex-col gap-3 w-full">
        {risks.map((risk, index) => {
          const isObj = typeof risk === 'object' && risk;
          const title = isObj ? (risk.title || '风险提示') : '风险提示';
          const description = isObj ? (risk.description || '') : String(risk);
          return (
            <Alert key={index} variant="warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>{title}</AlertTitle>
              <AlertDescription>{description}</AlertDescription>
            </Alert>
          );
        })}
      </div>
    );
  };

  // 渲染建议项目
  const renderSuggestions = (suggestions) => {
    if (!suggestions || suggestions.length === 0) {
      return <span className="text-muted-foreground">暂无建议</span>;
    }

    return (
      <div className="flex flex-col gap-3 w-full">
        {suggestions.map((suggestion, idx) => {
          const text = typeof suggestion === 'object' 
            ? (suggestion.text || suggestion.description || JSON.stringify(suggestion))
            : String(suggestion);
          return (
            <div key={idx} className="flex items-start gap-3 p-3 bg-green-50 rounded-lg">
              <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm leading-relaxed text-gray-700">{text}</p>
            </div>
          );
        })}
      </div>
    );
  };

  // 渲染预防措施
  const renderPreventiveMeasures = (measures) => {
    if (!measures || measures.length === 0) {
      return <span className="text-muted-foreground">暂无预防措施</span>;
    }

    return (
      <div className="flex flex-col gap-3 w-full">
        {measures.map((measure, idx) => {
          const text = typeof measure === 'object'
            ? (measure.text || measure.description || JSON.stringify(measure))
            : String(measure);
          return (
            <div key={idx} className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg">
              <Lightbulb className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm leading-relaxed text-gray-700">{text}</p>
            </div>
          );
        })}
      </div>
    );
  };

  // 格式化摘要文本
  const formatSummary = (summary) => {
    if (!summary) return '基于您最近的健康数据，AI为您生成了个性化的分析报告。';
    
    // 如果是 JSON 字符串，尝试解析
    if (typeof summary === 'string') {
      // 检查是否是 JSON 格式
      if (summary.trim().startsWith('{') || summary.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(summary);
          // 如果解析成功，提取有意义的文本
          if (typeof parsed === 'string') return parsed;
          if (parsed.summary) return parsed.summary;
          if (parsed.text) return parsed.text;
          if (parsed.message) return parsed.message;
          // 如果是对象但没有明确字段，格式化显示
          return Object.entries(parsed)
            .filter(([key]) => !['id', 'createdAt', 'updatedAt'].includes(key))
            .map(([key, value]) => {
              const label = key.replace(/_/g, ' ').replace(/([A-Z])/g, ' $1').trim();
              if (typeof value === 'object') {
                return `${label}：${JSON.stringify(value, null, 2)}`;
              }
              return `${label}：${value}`;
            })
            .join('\n\n');
        } catch (e) {
          // 解析失败，继续处理原始文本
        }
      }
      
      // 清理可能存在的 Markdown 符号和列表符号
      let cleaned = summary
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .replace(/^[-•*]\s*/gm, '')  // 移除列表符号
        .replace(/^\d+\.\s*/gm, '')  // 移除数字列表
        .replace(/\*\*(.*?)\*\*/g, '$1')  // 移除粗体标记
        .replace(/\*(.*?)\*/g, '$1')  // 移除斜体标记
        .trim();
      
      return cleaned;
    }
    
    return String(summary);
  };

  const toggleTestType = (type, checked) => {
    setSelectedTestTypes((prev) => {
      if (checked) {
        return Array.from(new Set([...prev, type]));
      }
      return prev.filter((item) => item !== type);
    });
  };

  const selectAllTests = () => {
    setSelectedTestTypes(testTypes.map((t) => t.type));
  };

  const clearAllTests = () => {
    setSelectedTestTypes([]);
  };

  const toggleSource = (key, checked) => {
    setSelectedSources((prev) => {
      if (checked) {
        return Array.from(new Set([...prev, key]));
      }
      return prev.filter((item) => item !== key);
    });
  };

  const sourceOptions = [
    { key: 'health', label: '健康记录', count: dailyCounts.health },
    { key: 'sleep', label: '睡眠记录', count: dailyCounts.sleep },
    { key: 'meal', label: '饮食记录', count: dailyCounts.meal },
    { key: 'biochemical', label: '生化检查', count: dailyCounts.biochemical }
  ];

  return (
    <div className="p-6">
      {/* 统计卡片 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard
          title="分析次数"
          value={statistics.totalAnalyses}
          icon={<Bot className="h-4 w-4" />}
        />
        <StatCard
          title="健康评分"
          value={statistics.healthScore}
          unit="分"
          icon={<Heart className="h-4 w-4" />}
        />
        <StatCard
          title="风险提示"
          value={statistics.riskCount}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatCard
          title="改善建议"
          value={statistics.suggestionCount}
          icon={<Lightbulb className="h-4 w-4" />}
        />
      </div>

      {/* 主要内容卡片 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-primary" />
            <CardTitle>AI健康分析</CardTitle>
          </div>
          <Button
            onClick={generateAnalysis}
            disabled={generating}
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                生成中...
              </>
            ) : (
              <>
                <LineChart className="h-4 w-4 mr-2" />
                生成新分析
              </>
            )}
          </Button>
        </CardHeader>
        <CardContent>
          {/* 筛选器 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
            <div className="flex gap-2">
              <Input
                type="date"
                value={dateRange.start}
                onChange={(e) => setDateRange(prev => ({ ...prev, start: e.target.value }))}
                placeholder="开始日期"
                className="flex-1"
              />
              <Input
                type="date"
                value={dateRange.end}
                onChange={(e) => setDateRange(prev => ({ ...prev, end: e.target.value }))}
                placeholder="结束日期"
                className="flex-1"
              />
            </div>
            <Select value={analysisType} onValueChange={setAnalysisType}>
              <SelectTrigger>
                <SelectValue placeholder="选择分析类型" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部类型</SelectItem>
                <SelectItem value="daily">每日分析</SelectItem>
                <SelectItem value="weekly">每周分析</SelectItem>
                <SelectItem value="monthly">每月分析</SelectItem>
                <SelectItem value="custom">自定义分析</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* 分析列表 */}
            <div className="lg:col-span-2">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <LoadingSpinner />
                </div>
              ) : analyses.length === 0 ? (
                <EmptyState
                  description="暂无AI分析记录"
                  action={
                    <Button onClick={generateAnalysis} disabled={generating}>
                      {generating ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          生成中...
                        </>
                      ) : (
                        '生成第一个分析'
                      )}
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-4">
                  {analyses.map((item) => (
                    <Card key={item.id} className="cursor-pointer hover:border-primary/50 transition-colors">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-4">
                          <div className="flex-shrink-0">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <Bot className="h-5 w-5 text-primary" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-2">
                              <span className="font-medium">{item.title || '健康分析报告'}</span>
                              {getTypeBadge(item.type)}
                              <span className="text-sm text-muted-foreground">
                                {dayjs(item.createdAt).format('YYYY-MM-DD HH:mm')}
                              </span>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium">健康评分:</span>
                                <div className="flex items-center gap-2">
                                  <Progress value={item.healthScore} className="w-16 h-2" />
                                  <span className={`text-sm font-bold ${getScoreColor(item.healthScore)}`}>
                                    {item.healthScore}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <AlertTriangle className="h-4 w-4 text-yellow-500" />
                                <span className="text-sm">风险: {item.risks ? item.risks.length : 0} 项</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Lightbulb className="h-4 w-4 text-green-500" />
                                <span className="text-sm">建议: {item.suggestions ? item.suggestions.length : 0} 项</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <CheckCircle className="h-4 w-4 text-blue-500" />
                                <span className="text-sm">预防: {item.preventiveMeasures ? item.preventiveMeasures.length : 0} 项</span>
                              </div>
                            </div>
                            <p className="text-sm text-muted-foreground line-clamp-2">
                              {formatSummary(item.summary).split(/\n{2,}/)[0]}
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => showAnalysisDetail(item)}
                          >
                            查看详情
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* 指定检查分析 */}
            <div className="lg:col-span-1">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">指定检查分析</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>检查日期</Label>
                    <Input
                      type="date"
                      value={testDate}
                      onChange={(e) => setTestDate(e.target.value)}
                    />
                  </div>

                  <div>
                    <Label className="text-muted-foreground text-xs">当日数据</Label>
                    <div className="mt-2 space-y-2">
                      {sourceOptions.map((item) => (
                        <div key={item.key} className="flex items-center justify-between py-2 border-b last:border-0">
                          <div className="flex items-center gap-2">
                            <Checkbox
                              id={`source-${item.key}`}
                              checked={selectedSources.includes(item.key)}
                              onCheckedChange={(checked) => toggleSource(item.key, checked)}
                            />
                            <Label htmlFor={`source-${item.key}`} className="cursor-pointer">
                              {item.label}
                            </Label>
                          </div>
                          <span className="text-sm text-muted-foreground">{item.count} 条</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <Label className="text-muted-foreground text-xs">当日检查类型</Label>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={selectAllTests}
                          disabled={!selectedSources.includes('biochemical') || testTypes.length === 0}
                          className="h-7 text-xs"
                        >
                          全选
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={clearAllTests}
                          disabled={!selectedSources.includes('biochemical') || selectedTestTypes.length === 0}
                          className="h-7 text-xs"
                        >
                          清空
                        </Button>
                      </div>
                    </div>
                    <div className="border rounded-md max-h-48 overflow-auto">
                      {testsLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <LoadingSpinner />
                        </div>
                      ) : !selectedSources.includes('biochemical') ? (
                        <div className="text-center py-8 text-muted-foreground text-sm">
                          未选择生化检查
                        </div>
                      ) : testTypes.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground text-sm">
                          当天暂无检查类型
                        </div>
                      ) : (
                        <div className="divide-y">
                          {testTypes.map((item) => (
                            <div key={item.type} className="flex items-center justify-between px-3 py-2">
                              <div className="flex items-center gap-2">
                                <Checkbox
                                  id={`test-${item.type}`}
                                  checked={selectedTestTypes.includes(item.type)}
                                  onCheckedChange={(checked) => toggleTestType(item.type, checked)}
                                />
                                <Label htmlFor={`test-${item.type}`} className="cursor-pointer text-sm">
                                  {item.type}
                                </Label>
                              </div>
                              <span className="text-sm text-muted-foreground">{item.count} 项</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <Button
                    className="w-full"
                    onClick={generateSelectedAnalysis}
                    disabled={generating || selectedSources.length === 0 || (selectedSources.includes('biochemical') && selectedTestTypes.length === 0)}
                  >
                    {generating ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        分析中...
                      </>
                    ) : (
                      '分析选中检查'
                    )}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 分析详情对话框 */}
      <Dialog open={modalVisible} onOpenChange={setModalVisible}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-primary" />
              <span>AI分析详情</span>
              {selectedAnalysis && getTypeBadge(selectedAnalysis.type)}
            </DialogTitle>
          </DialogHeader>

          {selectedAnalysis && (
            <div className="space-y-4">
              {/* 基本信息 */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Card>
                  <CardContent className="p-4">
                    <div className="text-sm text-muted-foreground mb-1">健康评分</div>
                    <div className="flex items-baseline gap-1">
                      <span className={`text-2xl font-bold ${getScoreColor(selectedAnalysis.healthScore)}`}>
                        {selectedAnalysis.healthScore}
                      </span>
                      <span className="text-sm">分</span>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="text-sm text-muted-foreground mb-1">分析时间</div>
                    <div className="flex items-center gap-2">
                      <History className="h-4 w-4 text-muted-foreground" />
                      <span className="text-lg font-semibold">
                        {dayjs(selectedAnalysis.createdAt).format('MM-DD HH:mm')}
                      </span>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="text-sm text-muted-foreground mb-1">数据来源</div>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-muted-foreground" />
                      <span className="text-lg font-semibold">
                        {selectedAnalysis.dataSource || '综合数据'}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* 数据概览 */}
              {selectedAnalysis.dataSummary && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">数据概览</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      {(() => {
                        const total = selectedAnalysis.dataSummary['总记录数'] || {};
                        const weight = selectedAnalysis.dataSummary['体重统计'] || {};
                        const bp = selectedAnalysis.dataSummary['血压统计'] || {};
                        const lines = [];
                        if (total) {
                          const h = total['健康记录'] ?? 0;
                          const s = total['睡眠记录'] ?? 0;
                          const m = total['饮食记录'] ?? 0;
                          const b = total['生化检查'] ?? 0;
                          lines.push(`总记录数：健康${h}、睡眠${s}、饮食${m}、生化${b}`);
                        }
                        if (Object.keys(weight).length) {
                          lines.push(`体重：平均${weight['平均值'] || '-'}，最高${weight['最高值'] || '-'}，最低${weight['最低值'] || '-'}`);
                        }
                        if (Object.keys(bp).length) {
                          lines.push(`血压：收缩压${bp['平均收缩压'] || '-'}，舒张压${bp['平均舒张压'] || '-'}`);
                        }
                        return lines.map((line, idx) => (
                          <p key={idx} className="text-sm">{line}</p>
                        ));
                      })()}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* 分析摘要 */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">分析摘要</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {formatSummary(selectedAnalysis.summary)
                      .split(/\n{2,}/)
                      .filter(p => p.trim())
                      .map((p, i) => (
                        <p key={i} className="text-sm leading-relaxed text-gray-700">{p}</p>
                      ))}
                  </div>
                </CardContent>
              </Card>

              {/* 风险提示 */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">风险提示</CardTitle>
                </CardHeader>
                <CardContent>
                  {renderRisks(selectedAnalysis.risks)}
                </CardContent>
              </Card>

              {/* 改善建议 */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">改善建议</CardTitle>
                </CardHeader>
                <CardContent>
                  {renderSuggestions(selectedAnalysis.suggestions)}
                </CardContent>
              </Card>

              {/* 预防措施 */}
              {selectedAnalysis.preventiveMeasures && selectedAnalysis.preventiveMeasures.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">预防措施</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {renderPreventiveMeasures(selectedAnalysis.preventiveMeasures)}
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">关闭</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AIAnalysis;