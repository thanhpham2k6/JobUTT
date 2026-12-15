import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bookmark,
  Briefcase,
  Building2,
  CalendarClock,
  Database,
  FileText,
  LogIn,
  LogOut,
  Search,
  Send,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { showInfo } = useToast();
  const navigate = useNavigate();

  const navCls = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
      isActive
        ? 'bg-tealbrand-600 text-white shadow-sm'
        : 'text-slate-200 hover:bg-white/10 hover:text-white'
    }`;

  const handleLogout = () => {
    logout();
    showInfo('Đã đăng xuất khỏi phiên JWT hiện tại.');
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-navy-700 bg-navy-800 text-white shadow-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-tealbrand-600 font-bold text-white shadow">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-extrabold tracking-tight text-white">
                Job<span className="text-tealbrand-500">UTT</span>
              </div>
              <div className="text-[11px] leading-none text-slate-300">
                MongoDB 7.0 rs0 · Nhóm 1 UTT
              </div>
            </div>
          </Link>
        </div>

        <nav className="flex flex-wrap items-center gap-1">
          <NavLink to="/" end className={navCls}>
            <Search className="h-4 w-4" />
            Tìm việc ($facet)
          </NavLink>

          {user?.role === 'CANDIDATE' && (
            <>
              <NavLink to="/candidate/resumes" className={navCls}>
                <FileText className="h-4 w-4" />
                CV của tôi
              </NavLink>
              <NavLink to="/candidate/saved-jobs" className={navCls}>
                <Bookmark className="h-4 w-4" />
                Tin đã lưu
              </NavLink>
              <NavLink to="/candidate/applications" className={navCls}>
                <Send className="h-4 w-4" />
                Đơn đã nộp
              </NavLink>
              <NavLink to="/candidate/interviews" className={navCls}>
                <CalendarClock className="h-4 w-4" />
                Lịch PV
              </NavLink>
            </>
          )}

          {user?.role === 'HR' && (
            <>
              <NavLink to="/hr/company" className={navCls}>
                <Building2 className="h-4 w-4" />
                Công ty
              </NavLink>
              <NavLink to="/hr/jobs" className={navCls}>
                <Briefcase className="h-4 w-4" />
                Tin tuyển dụng
              </NavLink>
              <NavLink to="/hr/applications" className={navCls}>
                <Send className="h-4 w-4" />
                Duyệt đơn
              </NavLink>
              <NavLink to="/hr/interviews" className={navCls}>
                <CalendarClock className="h-4 w-4" />
                Lịch PV
              </NavLink>
              <NavLink to="/analytics" className={navCls}>
                <BarChart3 className="h-4 w-4" />
                Thống kê Views
              </NavLink>
            </>
          )}

          {user?.role === 'ADMIN' && (
            <>
              <NavLink to="/analytics" className={navCls}>
                <BarChart3 className="h-4 w-4" />
                Thống kê Views
              </NavLink>
              <NavLink to="/admin" className={navCls}>
                <ShieldCheck className="h-4 w-4" />
                Quản trị ADMIN
              </NavLink>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <div className="hidden text-right sm:block">
                <div className="text-xs font-semibold text-white">{user.full_name}</div>
                <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-300">
                  <span className="rounded bg-tealbrand-600/30 px-1.5 py-0.5 font-mono text-[10px] font-bold text-tealbrand-100">
                    {user.role}
                  </span>
                  <span className="max-w-[150px] truncate">{user.email}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                <LogIn className="h-3.5 w-3.5" />
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-lg bg-tealbrand-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-tealbrand-500"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Đăng ký
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
