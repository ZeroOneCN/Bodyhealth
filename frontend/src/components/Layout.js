import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Layout as AntLayout,
  Menu,
  Avatar,
  Dropdown,
  Button,
  message,
  Drawer,
} from 'antd';
import {
  DashboardOutlined,
  HeartOutlined,
  MoonOutlined,
  CoffeeOutlined,
  ExperimentOutlined,
  RobotOutlined,
  SettingOutlined,
  TeamOutlined,
  UserOutlined,
  BarChartOutlined,
  LogoutOutlined,
  MenuOutlined,
} from '@ant-design/icons';
import { getUser, logout, setUser as setStoredUser } from '../utils/auth';
import { userAPI } from '../utils/api';

const { Header, Sider, Content } = AntLayout;

const Layout = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerVisible, setMobileDrawerVisible] = useState(false);
  const [user, setUser] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isAdminMode = location.pathname.startsWith('/admin');
  const SIDER_WIDTH = 240;
  const COLLAPSED_WIDTH = 80;
  const HEADER_HEIGHT = 64;
  const effectiveSiderWidth = isMobile ? 0 : (collapsed ? COLLAPSED_WIDTH : SIDER_WIDTH);

  const userMenuItems = [
    ...(!isAdminMode
      ? [{
        key: 'profile',
        icon: <UserOutlined />,
        label: '个人资料',
        onClick: () => navigate('/settings'),
      }]
      : []),
    ...(!isAdminMode
      ? [{
        type: 'divider',
      }]
      : []),
    ...(user?.is_admin && !isAdminMode
      ? [{
        key: 'admin',
        icon: <SettingOutlined />,
        label: '管理入口',
        onClick: () => navigate('/admin/analytics'),
      }, {
        type: 'divider',
      }]
      : []),
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: handleLogout,
    },
  ];

  const userMenuItemsForDropdown = userMenuItems.filter((it, idx, arr) => {
    if (it?.type !== 'divider') return true;
    const prev = arr[idx - 1];
    const next = arr[idx + 1];
    return !!prev && !!next && prev.type !== 'divider' && next.type !== 'divider';
  });

  const userMenuTitle = isAdminMode ? '管理后台' : '健康管理系统';

  const userSiteMenuItems = [
    {
      key: '/dashboard',
      icon: <DashboardOutlined />,
      label: '仪表板',
    },
    {
      key: '/health-records',
      icon: <HeartOutlined />,
      label: '健康记录',
    },
    {
      key: '/sleep-records',
      icon: <MoonOutlined />,
      label: '睡眠记录',
    },
    {
      key: '/meal-records',
      icon: <CoffeeOutlined />,
      label: '用餐记录',
    },
    {
      key: '/biochemical-tests',
      icon: <ExperimentOutlined />,
      label: '生化检查',
    },
    {
      key: '/ai-analysis',
      icon: <RobotOutlined />,
      label: 'AI分析',
    },
    {
      key: '/shares',
      icon: <TeamOutlined />,
      label: '共享与邀请',
    },
    {
      key: '/settings',
      icon: <SettingOutlined />,
      label: '系统设置',
    },
  ];

  const adminSiteMenuItems = [
    {
      key: '/admin/analytics',
      icon: <BarChartOutlined />,
      label: '数据分析',
    },
    {
      key: '/admin/users',
      icon: <UserOutlined />,
      label: '用户详情',
    },
    {
      key: '/admin/units',
      icon: <SettingOutlined />,
      label: '生化单位',
    },
    {
      key: '/admin/templates',
      icon: <ExperimentOutlined />,
      label: '公用模板',
    },
    {
      key: '/admin/system-config',
      icon: <SettingOutlined />,
      label: '系统配置',
    },
  ];

  const menuItems = isAdminMode ? adminSiteMenuItems : userSiteMenuItems;

  // 检测屏幕尺寸
  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobile(window.innerWidth <= 768);
      if (window.innerWidth <= 768) {
        setCollapsed(true);
      }
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  // 获取用户信息
  useEffect(() => {
    const loadUserInfo = async () => {
      try {
        const cachedUser = getUser();
        if (cachedUser) {
          setUser(cachedUser);
        }

        // 从服务器获取最新用户信息
        const response = await userAPI.getProfile();
        setUser(response.user);
        setStoredUser(response.user);
      } catch (error) {
        console.error('Failed to load user info:', error);
        const cachedUser = getUser();
        if (cachedUser) {
          setUser(cachedUser);
        }
      }
    };

    loadUserInfo();
  }, []);

  useEffect(() => {
    const syncUserFromStorage = () => {
      setUser(getUser());
    };

    window.addEventListener('storage', syncUserFromStorage);
    window.addEventListener('health_app_user_updated', syncUserFromStorage);

    return () => {
      window.removeEventListener('storage', syncUserFromStorage);
      window.removeEventListener('health_app_user_updated', syncUserFromStorage);
    };
  }, []);

  // 处理菜单点击
  const handleMenuClick = ({ key }) => {
    navigate(key);
    if (isMobile) {
      setMobileDrawerVisible(false);
    }
  };

  // 处理退出登录
  function handleLogout() {
    message.success('已退出登录');
    logout();
  }

  // 侧边栏内容
  const siderContent = (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderBottom: '1px solid #f0f0f0',
          background: '#fff',
        }}
      >
        <h2 style={{ margin: 0, color: '#1890ff', fontSize: collapsed ? 16 : 20 }}>
          {collapsed ? (isAdminMode ? '管理' : '健康') : userMenuTitle}
        </h2>
      </div>
      <Menu
        theme="light"
        mode="inline"
        selectedKeys={[location.pathname]}
        items={menuItems}
        onClick={handleMenuClick}
        style={{ flex: 1, borderRight: 0 }}
      />
    </div>
  );

  return (
    <AntLayout style={{ minHeight: '100vh' }}>
      {/* 桌面端侧边栏 */}
      {!isMobile && (
        <Sider
          trigger={null}
          collapsible
          collapsed={collapsed}
          width={SIDER_WIDTH}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            height: '100vh',
            zIndex: 999,
            background: '#fff',
            boxShadow: '2px 0 8px rgba(0,0,0,0.15)',
          }}
        >
          {siderContent}
        </Sider>
      )}

      {/* 移动端抽屉 */}
      {isMobile && (
        <Drawer
          title="菜单"
          placement="left"
          onClose={() => setMobileDrawerVisible(false)}
          open={mobileDrawerVisible}
          bodyStyle={{ padding: 0 }}
          width={240}
        >
          {siderContent}
        </Drawer>
      )}

      <AntLayout>
        {/* 头部 */}
        <Header
          style={{
            position: 'fixed',
            top: 0,
            left: effectiveSiderWidth,
            right: 0,
            height: HEADER_HEIGHT,
            padding: '0 24px',
            background: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
            zIndex: 1000,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center' }}>
            {isMobile ? (
              <Button
                type="text"
                icon={<MenuOutlined />}
                onClick={() => setMobileDrawerVisible(true)}
                style={{ marginRight: 16 }}
              />
            ) : (
              <Button
                type="text"
                icon={collapsed ? <MenuOutlined /> : <MenuOutlined />}
                onClick={() => setCollapsed(!collapsed)}
                style={{ marginRight: 16 }}
              />
            )}
            <h3 style={{ margin: 0, color: '#333' }}>
              {menuItems.find(item => item.key === location.pathname)?.label || userMenuTitle}
            </h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center' }}>
            <Dropdown
              menu={{ items: userMenuItemsForDropdown }}
              placement="bottomRight"
              trigger={['click']}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  transition: 'background-color 0.3s',
                  height: 40,
                  boxSizing: 'border-box',
                  overflow: 'hidden',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f5f5f5';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <Avatar
                  size="small"
                  icon={<UserOutlined />}
                  style={{ marginRight: 8, backgroundColor: '#1890ff' }}
                />
                <span style={{ color: '#333', fontWeight: 500 }}>
                  {user?.name || user?.username || '用户'}
                </span>
              </div>
            </Dropdown>
          </div>
        </Header>

        {/* 内容区域 */}
        <Content
          style={{
            marginTop: HEADER_HEIGHT,
            marginLeft: effectiveSiderWidth,
            padding: '24px',
            background: '#fff',
            borderRadius: '8px',
            height: `calc(100vh - ${HEADER_HEIGHT}px)`,
            overflow: 'auto',
          }}
        >
          <Outlet />
        </Content>
      </AntLayout>
    </AntLayout>
  );
};

export default Layout;
