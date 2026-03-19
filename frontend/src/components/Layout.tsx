// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  LayoutDashboard,
  Heart,
  Moon,
  Coffee,
  FlaskConical,
  Bot,
  Settings,
  Users,
  User as UserIcon,
  BarChart3,
  LogOut,
  Menu as MenuIcon,
} from 'lucide-react';
import { getUser, logout, setUser as setStoredUser } from '../utils/auth';
import { userAPI } from '../utils/api';
import type { User } from '../types';

interface MenuItem {
  key: string;
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  type?: string;
}

const Layout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerVisible, setMobileDrawerVisible] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isAdminMode = location.pathname.startsWith('/admin');
  const SIDER_WIDTH = 240;
  const COLLAPSED_WIDTH = 80;
  const HEADER_HEIGHT = 64;
  const effectiveSiderWidth = isMobile ? 0 : (collapsed ? COLLAPSED_WIDTH : SIDER_WIDTH);

  const handleLogout = () => {
    setLogoutDialogOpen(true);
  };

  const confirmLogout = () => {
    logout();
    navigate('/login');
    setLogoutDialogOpen(false);
  };

  const userMenuItems: MenuItem[] = [
    ...(!isAdminMode
      ? [{
        key: 'profile',
        icon: <UserIcon className="w-4 h-4" />,
        label: '个人资料',
        onClick: () => navigate('/settings'),
      }]
      : []),
    ...(!isAdminMode
      ? [{
        key: 'divider1',
        icon: null,
        label: '',
        type: 'divider',
      }]
      : []),
    ...(user?.is_admin && !isAdminMode
      ? [{
        key: 'admin',
        icon: <Settings className="w-4 h-4" />,
        label: '管理入口',
        onClick: () => navigate('/admin/analytics'),
      }, {
        key: 'divider2',
        icon: null,
        label: '',
        type: 'divider',
      }]
      : []),
    {
      key: 'logout',
      icon: <LogOut className="w-4 h-4" />,
      label: '退出登录',
      onClick: handleLogout,
    },
  ];

  const userMenuItemsForDropdown = userMenuItems.filter((it, idx, arr) => {
    if (it?.type === 'divider') {
      const prev = arr[idx - 1];
      const next = arr[idx + 1];
      return !!prev && !!next && prev.type !== 'divider' && next.type !== 'divider';
    }
    return true;
  });

  const userMenuTitle = isAdminMode ? '管理后台' : '健康管理系统';

  const userSiteMenuItems: MenuItem[] = [
    { key: '/dashboard', icon: <LayoutDashboard className="w-5 h-5" />, label: '仪表板' },
    { key: '/health-records', icon: <Heart className="w-5 h-5" />, label: '健康记录' },
    { key: '/sleep-records', icon: <Moon className="w-5 h-5" />, label: '睡眠记录' },
    { key: '/meal-records', icon: <Coffee className="w-5 h-5" />, label: '用餐记录' },
    { key: '/biochemical-tests', icon: <FlaskConical className="w-5 h-5" />, label: '生化检查' },
    { key: '/ai-analysis', icon: <Bot className="w-5 h-5" />, label: 'AI分析' },
    { key: '/shares', icon: <Users className="w-5 h-5" />, label: '共享与邀请' },
    { key: '/settings', icon: <Settings className="w-5 h-5" />, label: '系统设置' },
  ];

  const adminSiteMenuItems: MenuItem[] = [
    { key: '/admin/analytics', icon: <BarChart3 className="w-5 h-5" />, label: '数据分析' },
    { key: '/admin/users', icon: <UserIcon className="w-5 h-5" />, label: '用户详情' },
    { key: '/admin/units', icon: <Settings className="w-5 h-5" />, label: '生化单位' },
    { key: '/admin/templates', icon: <FlaskConical className="w-5 h-5" />, label: '公用模板' },
    { key: '/admin/system-config', icon: <Settings className="w-5 h-5" />, label: '系统配置' },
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
        setUser(response.user || null);
        if (response.user) {
          setStoredUser(response.user);
        }
      } catch {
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
  const handleMenuClick = (key: string) => {
    navigate(key);
    if (isMobile) {
      setMobileDrawerVisible(false);
    }
  };

  // 侧边栏内容
  const siderContent = (
    <div className="h-full flex flex-col bg-white">
      <div
        className="h-16 flex items-center justify-center border-b border-gray-200 bg-white gap-2"
      >
        {/* 红十字 SVG 图标 */}
        <svg width="24" height="24" viewBox="0 0 100 100" className="flex-shrink-0">
          <rect x="35" y="10" width="30" height="80" rx="4" fill="#dc2626"/>
          <rect x="10" y="35" width="80" height="30" rx="4" fill="#dc2626"/>
        </svg>
        {!collapsed && (
          <h2 className="m-0 text-blue-600 text-xl font-semibold">
            {userMenuTitle}
          </h2>
        )}
      </div>
      <nav className="flex-1 overflow-y-auto py-2">
        {menuItems.map(item => (
          <div
            key={item.key}
            onClick={() => handleMenuClick(item.key)}
            className={`
              flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors
              ${location.pathname === item.key
                ? 'bg-blue-50 text-blue-600 border-r-2 border-blue-500'
                : 'text-gray-600 hover:bg-gray-100'
              }
              ${collapsed ? 'justify-center' : ''}
            `}
          >
            {item.icon}
            {!collapsed && <span className="text-sm">{item.label}</span>}
          </div>
        ))}
      </nav>
    </div>
  );

  const dropdownItems = userMenuItemsForDropdown.filter(item => item.type !== 'divider');

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 桌面端侧边栏 */}
      {!isMobile && (
        <div
          className="fixed top-0 left-0 h-screen bg-white z-[999]"
          style={{
            width: collapsed ? COLLAPSED_WIDTH : SIDER_WIDTH,
            boxShadow: '2px 0 8px rgba(0,0,0,0.15)',
            transition: 'width 0.2s ease',
          }}
        >
          {siderContent}
        </div>
      )}

      {/* 移动端抽屉 */}
      {isMobile && (
        <Dialog open={mobileDrawerVisible} onOpenChange={setMobileDrawerVisible}>
          <DialogContent className="p-0 max-w-[240px]">
            <DialogHeader className="sr-only">
              <DialogTitle>菜单</DialogTitle>
            </DialogHeader>
            <div className="w-[240px]">
              {siderContent}
            </div>
          </DialogContent>
        </Dialog>
      )}

      <div
        className="transition-all duration-200"
        style={{ marginLeft: effectiveSiderWidth }}
      >
        {/* 头部 */}
        <header
          className="fixed top-0 right-0 h-16 px-6 bg-white flex items-center justify-between z-[998]"
          style={{
            left: effectiveSiderWidth,
            boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          }}
        >
          <div className="flex items-center">
            {isMobile ? (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMobileDrawerVisible(true)}
                className="mr-4"
              >
                <MenuIcon className="w-5 h-5" />
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCollapsed(!collapsed)}
                className="mr-4"
              >
                <MenuIcon className="w-5 h-5" />
              </Button>
            )}
            <h3 className="m-0 text-gray-800 text-lg font-medium">
              {menuItems.find(item => item.key === location.pathname)?.label || userMenuTitle}
            </h3>
          </div>

          <div className="flex items-center">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <div className="flex items-center cursor-pointer px-2 py-1 rounded-md hover:bg-gray-100 transition-colors">
                  <Avatar className="w-8 h-8 mr-2 bg-blue-500">
                    <AvatarFallback className="bg-blue-500 text-white text-sm">
                      {(user?.name || user?.username || '用户').charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-gray-800 font-medium">
                    {user?.name || user?.username || '用户'}
                  </span>
                </div>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 z-[1100]">
                {dropdownItems.map((item, index) => {
                  const prevItem = userMenuItemsForDropdown[index - 1];
                  const currentItem = userMenuItemsForDropdown[index];

                  return (
                    <React.Fragment key={item.key}>
                      {prevItem?.type === 'divider' && <DropdownMenuSeparator />}
                      <DropdownMenuItem onClick={item.onClick} className="cursor-pointer">
                        <span className="mr-2">{item.icon}</span>
                        {item.label}
                      </DropdownMenuItem>
                    </React.Fragment>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* 内容区域 - 移除固定高度和overflow-auto */}
        <main
          className="bg-gray-50 p-6"
          style={{
            marginTop: HEADER_HEIGHT,
            minHeight: `calc(100vh - ${HEADER_HEIGHT}px)`,
          }}
        >
          <Outlet />
        </main>
      </div>

      {/* 退出登录确认弹窗 */}
      <Dialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>确认退出</DialogTitle>
            <DialogDescription>
              您确定要退出登录吗？
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLogoutDialogOpen(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={confirmLogout}>
              退出登录
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Layout;