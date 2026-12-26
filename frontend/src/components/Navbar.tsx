import React from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bookmark,
  Briefcase,
  Building2,
  CalendarClock,
  FileText,
  Flame,
  Laptop,
  LogIn,
  LogOut,
  Search,
  Send,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ROLE_LABELS } from '../utils/format';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { showInfo } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const searchParams = new URLSearchParams(location.search);
  const isHomeAll =
    location.pathname === '/' && !searchParams.get('salary') && !searchParams.get('work_mode');
  const rawSalary = searchParams.get('salary');
  const isHomeHighSalary =
    location.pathname === '/' &&
    (rawSalary === '30000000+' || rawSalary?.trim() === '30000000' && rawSalary.endsWith(' '));
  const isHomeRemote = location.pathname === '/' && searchParams.get('work_mode') === 'REMOTE';

  const tabClass = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
      active
        ? 'bg-utt-50 text-utt-700 ring-1 ring-inset ring-utt-200'
        : 'text-navy-800 hover:bg-utt-50/70 hover:text-utt-600'
    }`;

  const navCls = ({ isActive }: { isActive: boolean }) => tabClass(isActive);

  const handleGoHomeSearch = () => {
    navigate('/', { state: { resetAt: Date.now() } });
  };

  const handleLogout = () => {
    logout();
    showInfo('Đã đăng xuất thành công.');
    navigate('/');
  };

  return (
    <header
      id="site-navbar"
      className="sticky top-0 z-40 border-b border-slate-200 bg-white text-navy-900 shadow-sm transition-[transform,visibility] duration-200"
    >
      <div className="h-1.5 w-full bg-gradient-to-r from-utt-700 via-utt-600 to-utt-400" />
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleGoHomeSearch}
            className="flex items-center gap-2.5 text-left"
          >
            <img
              src="/jobutt-logo.png"
              alt="Logo JobUTT"
              className="h-10 w-10 shrink-0 rounded-xl object-contain shadow-sm"
            />
            <div>
              <div className="text-base font-extrabold tracking-tight text-navy-800">
                Job<span className="text-utt-600">UTT</span>
              </div>
              <div className="text-[11px] leading-none text-slate-500">
                Cổng việc làm trực tuyến
              </div>
            </div>
          </button>
        </div>

        <nav className="flex flex-wrap items-center gap-1">
          <button type="button" onClick={handleGoHomeSearch} className={tabClass(isHomeAll)}>
            <Search className="h-4 w-4" />
            Việc làm
          </button>

          {!user && (
            <>
              <Link to="/?salary=30000000%2B" className={tabClass(isHomeHighSalary)}>
                <Flame className="h-4 w-4 text-utt-600" />
                Việc lương cao
              </Link>
              <Link to="/?work_mode=REMOTE" className={tabClass(isHomeRemote)}>
                <Laptop className="h-4 w-4" />
                Làm từ xa
              </Link>
              <Link to="/candidate/resumes" className={tabClass(false)}>
                <FileText className="h-4 w-4" />
                Tạo CV
              </Link>
            </>
          )}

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
                Thống kê
              </NavLink>
            </>
          )}

          {user?.role === 'ADMIN' && (
            <>
              <NavLink to="/analytics" className={navCls}>
                <BarChart3 className="h-4 w-4" />
                Thống kê
              </NavLink>
              <NavLink to="/admin" className={navCls}>
                <ShieldCheck className="h-4 w-4" />
                Quản trị
              </NavLink>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <div className="hidden text-right sm:block">
                <div className="text-xs font-semibold text-navy-900">{user.full_name}</div>
                <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-500">
                  <span className="rounded border border-utt-200 bg-utt-50 px-1.5 py-0.5 text-[10px] font-semibold text-utt-700">
                    {ROLE_LABELS[user.role]}
                  </span>
                  <span className="max-w-[150px] truncate">{user.email}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 transition hover:border-utt-300 hover:bg-utt-50 hover:text-utt-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 rounded-lg border border-navy-800/25 px-3 py-1.5 text-xs font-semibold text-navy-800 transition hover:border-utt-400 hover:bg-utt-50 hover:text-utt-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                Đăng nhập
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-lg bg-utt-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-utt-700"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Đăng ký
              </Link>
              <span className="hidden h-5 w-px bg-slate-200 md:inline-block" />
              <Link
                to="/register?role=HR"
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-800 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-navy-700"
              >
                <Building2 className="h-3.5 w-3.5 text-utt-300" />
                Đăng tuyển &amp; Tìm hồ sơ
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
