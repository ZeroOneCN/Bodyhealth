import React from 'react';
import { Navigate } from 'react-router-dom';
import { isAuthenticated } from '../utils/auth';

const PublicRoute = ({ children }) => {
  if (isAuthenticated()) {
    // 如果已经登录，重定向到仪表板
    return <Navigate to="/dashboard" replace />;
  }
  
  return children;
};

export default PublicRoute;