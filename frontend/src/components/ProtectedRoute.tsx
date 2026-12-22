import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { UserRole } from '../types/api';
import { ROLE_LABELS } from '../utils/format';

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
        Đang tải thông tin phiên làm việc...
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
        <h2 className="text-lg font-bold text-rose-950">
          Bạn không có quyền truy cập khu vực này
        </h2>
        <p className="mt-1 text-sm text-rose-800">
          Vai trò hiện tại là <strong>{ROLE_LABELS[user.role]}</strong>. Chức năng này chỉ dành cho:{' '}
          <strong>{allowedRoles.map((r) => ROLE_LABELS[r]).join(', ')}</strong>.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};
