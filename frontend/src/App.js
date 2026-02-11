import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import 'antd/dist/reset.css';
import './App.css';

// 导入页面组件
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import HealthRecords from './pages/HealthRecords';
import SleepRecords from './pages/SleepRecords';
import MealRecords from './pages/MealRecords';
import BiochemicalTests from './pages/BiochemicalTests';
import AIAnalysis from './pages/AIAnalysis';
import Settings from './pages/Settings';
import Shares from './pages/Shares';
import AdminTemplates from './pages/AdminTemplates';
import AdminUnits from './pages/AdminUnits';
import AdminSystemConfig from './pages/AdminSystemConfig';
import AdminUsers from './pages/AdminUsers';
import AdminAnalytics from './pages/AdminAnalytics';
import Layout from './components/Layout';

// 导入工具函数
import { getToken, getUser } from './utils/auth';

const UserRoute = ({ children }) => {
  const token = getToken();
  const user = getUser();
  if (!token) return <Navigate to="/login" />;
  if (user?.is_admin) return <Navigate to="/admin/analytics" />;
  return children;
};

const AdminRoute = ({ children }) => {
  const token = getToken();
  const user = getUser();
  if (!token) return <Navigate to="/login" />;
  if (user && user.is_admin === false) return <Navigate to="/dashboard" />;
  return children;
};

// 公共路由组件（已登录用户重定向到仪表板）
const PublicRoute = ({ children }) => {
  const token = getToken();
  const user = getUser();
  return token
    ? <Navigate to={user?.is_admin ? '/admin/analytics' : '/dashboard'} />
    : children;
};

function App() {
  return (
    <ConfigProvider locale={zhCN}>
      <div className="App">
        <Routes>
          {/* 公共路由 */}
          <Route 
            path="/login" 
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            } 
          />
          <Route 
            path="/register" 
            element={
              <PublicRoute>
                <Register />
              </PublicRoute>
            } 
          />
          
          {/* 私有路由 */}
          <Route 
            path="/admin" 
            element={
              <AdminRoute>
                <Layout />
              </AdminRoute>
            }
          >
            <Route index element={<Navigate to="/admin/analytics" />} />
            <Route path="templates" element={<AdminTemplates />} />
            <Route path="units" element={<AdminUnits />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="analytics" element={<AdminAnalytics />} />
            <Route path="system-config" element={<AdminSystemConfig />} />
          </Route>

          <Route 
            path="/" 
            element={
              <UserRoute>
                <Layout />
              </UserRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="health-records" element={<HealthRecords />} />
            <Route path="sleep-records" element={<SleepRecords />} />
            <Route path="meal-records" element={<MealRecords />} />
            <Route path="biochemical-tests" element={<BiochemicalTests />} />
            <Route path="ai-analysis" element={<AIAnalysis />} />
            <Route path="shares" element={<Shares />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          
          {/* 404 重定向 */}
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </div>
    </ConfigProvider>
  );
}

export default App;
