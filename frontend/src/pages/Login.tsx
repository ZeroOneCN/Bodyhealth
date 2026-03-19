import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { authAPI } from '@/utils/api';
import { setToken, setUser } from '@/utils/auth';
import { Heart, Lock, User, ArrowRight, Activity } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import type { User as UserType } from '@/types';

interface LocationState {
  from?: { pathname: string };
}

const Login: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const from = (location.state as LocationState)?.from?.pathname || '/dashboard';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await authAPI.login({ account, password });

      setToken((response as { token: string }).token);
      setUser((response as { user: UserType }).user);

      const user = (response as { user: UserType }).user;
      const isAdmin = !!user?.is_admin;
      const normalizedFrom = String(from || '');
      const nextPath = isAdmin
        ? (normalizedFrom.startsWith('/admin') ? normalizedFrom : '/admin/analytics')
        : (normalizedFrom.startsWith('/admin') ? '/dashboard' : (normalizedFrom || '/dashboard'));

      navigate(nextPath, { replace: true });
    } catch (error: unknown) {
      const apiError = error as { response?: { data?: { error_code?: string; reason?: string } } };
      if (apiError?.response?.data?.error_code === 'USER_BANNED') {
        const reason = apiError?.response?.data?.reason || '账号已被封禁，请联系管理员';
        toast({
          title: '提示',
          description: reason,
          variant: 'destructive',
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-md">
        {/* Logo and Title */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-500 shadow-lg mb-4">
            <Heart className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">
            健康管理系统
          </h1>
          <p className="text-gray-500 mt-2">您的健康数据管家</p>
        </div>

        {/* Login Card */}
        <Card className="border-0 shadow-lg">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-2xl font-semibold">登录</CardTitle>
            <CardDescription>
              输入您的账户信息登录系统
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="account" required>邮箱或手机号</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="account"
                    type="text"
                    placeholder="请输入邮箱或手机号"
                    value={account}
                    onChange={(e) => setAccount(e.target.value)}
                    className="pl-10"
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" required>密码</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="请输入密码"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10"
                    required
                  />
                </div>
              </div>
              <Button
                type="submit"
                className="w-full bg-blue-500 hover:bg-blue-600"
                disabled={loading}
              >
                {loading && <Activity className="mr-2 h-4 w-4 animate-spin" />}
                登录
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-gray-500">
                  还没有账户？
                </span>
              </div>
            </div>

            <Button
              variant="outline"
              className="w-full"
              onClick={() => navigate('/register')}
            >
              立即注册
            </Button>
          </CardContent>
        </Card>

        {/* Features */}
        <div className="mt-8 grid grid-cols-3 gap-4 text-center">
          <div className="space-y-1">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-blue-100">
              <Activity className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-xs text-gray-500">健康追踪</p>
          </div>
          <div className="space-y-1">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-red-100">
              <Heart className="w-5 h-5 text-red-600" />
            </div>
            <p className="text-xs text-gray-500">数据分析</p>
          </div>
          <div className="space-y-1">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-green-100">
              <svg className="w-5 h-5 text-green-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
              </svg>
            </div>
            <p className="text-xs text-gray-500">AI 建议</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;