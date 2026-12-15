import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types/api';

interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  allowedRoles,
  children,
}) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
        Đang xác thực phiên đăng nhập JWT...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto my-12 max-w-lg rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-600" />
        <span className="inline-block rounded bg-rose-700 px-2 py-0.5 font-mono text-xs font-bold text-white">
          HTTP 403 · RBAC FORBIDDEN
        </span>
        <h2 className="mt-2 text-lg font-bold text-rose-950">
          Bạn không có quyền truy cập khu vực này
        </h2>
        <p className="mt-1 text-sm text-rose-800">
          Vai trò hiện tại là <strong>{user.role}</strong>. Chức năng này chỉ dành cho:{' '}
          <strong>{allowedRoles.join(', ')}</strong>.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};
