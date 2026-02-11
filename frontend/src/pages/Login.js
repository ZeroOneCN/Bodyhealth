import React, { useState } from 'react';
import { Form, Input, Button, Card, message, Typography, Divider, Modal } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { authAPI, userAPI } from '../utils/api';
import { setToken, setUser } from '../utils/auth';

const { Title, Text } = Typography;

const Login = () => {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  
  // 获取重定向路径
  const from = location.state?.from?.pathname || '/dashboard';

  const onFinish = async (values) => {
    console.log('Login form submitted:', values);
    setLoading(true);
    try {
      console.log('Calling authAPI.login...');
      const response = await authAPI.login(values);
      console.log('Login response:', response);
      
      // 保存token和用户信息
      setToken(response.token);
      setUser(response.user);
      
      message.success('登录成功！');
      const isAdmin = !!response?.user?.is_admin;
      const normalizedFrom = String(from || '');
      const nextPath = isAdmin
        ? (normalizedFrom.startsWith('/admin') ? normalizedFrom : '/admin/templates')
        : (normalizedFrom.startsWith('/admin') ? '/dashboard' : (normalizedFrom || '/dashboard'));
      const user = response?.user;
      const hasPhone = !!user?.phone;
      const hasEmail = !!user?.email;
      const dismissed = !!user?.email_prompt_dismissed_at;
      const shouldPrompt = !isAdmin && hasPhone && !hasEmail && !dismissed;
      if (shouldPrompt) {
        Modal.confirm({
          title: '完善邮箱',
          content: '为保障账号安全与找回能力，建议补充邮箱。',
          okText: '去完善',
          cancelText: '以后再说',
          onOk: () => {
            navigate('/settings', { replace: true });
          },
          onCancel: async () => {
            try {
              const res = await userAPI.dismissEmailPrompt();
              if (res?.user) {
                setUser(res.user);
              }
            } catch (e) {
            }
            navigate(nextPath, { replace: true });
          }
        });
        return;
      }
      navigate(nextPath, { replace: true });
    } catch (error) {
      console.error('Login failed:', error);
      if (error?.response?.data?.error_code === 'USER_BANNED') {
        const reason = error?.response?.data?.reason || '账号已被封禁，请联系管理员';
        Modal.error({
          title: '账号已被封禁',
          content: (
            <div>
              <div style={{ marginBottom: 8 }}>{reason}</div>
              <div>请联系管理员处理。</div>
            </div>
          ),
          okText: '知道了'
        });
        return;
      }
      // API工具已经处理了错误消息显示
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #f0f5ff 0%, #e6f4ff 100%)',
        padding: '20px',
      }}
    >
      <Card
        style={{
          width: '100%',
          maxWidth: 400,
          boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
          borderRadius: '12px',
        }}
        bodyStyle={{ padding: '40px' }}
      >
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <Title level={2} style={{ color: '#1677ff', marginBottom: '8px' }}>
            健康管理系统
          </Title>
          <Text type="secondary">请登录您的账户</Text>
        </div>

        <Form
          name="login"
          onFinish={onFinish}
          autoComplete="off"
          size="large"
        >
          <Form.Item
            name="account"
            rules={[
              { required: true, message: '请输入邮箱或手机号！' },
              () => ({
                validator(_, value) {
                  if (!value) return Promise.resolve();
                  const trimmed = String(value).trim();
                  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
                  const isPhone = /^1[3-9]\d{9}$/.test(trimmed);
                  if (isEmail || isPhone) {
                    return Promise.resolve();
                  }
                  return Promise.reject(new Error('请输入有效的邮箱或手机号！'));
                }
              })
            ]}
          >
            <Input
              prefix={<UserOutlined />}
              placeholder="邮箱或手机号"
              autoComplete="email"
            />
          </Form.Item>

          <Form.Item
            name="password"
            rules={[
              { required: true, message: '请输入密码！' },
              { min: 6, message: '密码至少6个字符！' },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="密码"
              autoComplete="current-password"
            />
          </Form.Item>

          <Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              loading={loading}
              block
              style={{
                height: '48px',
                fontSize: '16px',
                fontWeight: '500',
              }}
            >
              登录
            </Button>
          </Form.Item>
        </Form>

        <Divider>
          <Text type="secondary">还没有账户？</Text>
        </Divider>

        <div style={{ textAlign: 'center' }}>
          <Link to="/register">
            <Button type="link" size="large">
              立即注册
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
};

export default Login;
