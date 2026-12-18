import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  ChevronDown,
  FileText,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  User as UserIcon,
  Briefcase,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { interviewsApi } from '../api/endpoints';
import type { Interview } from '../types/api';
import { formatDateVn, getInitials } from '../utils/visuals';

export function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [meOpen, setMeOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [upcomingInterviews, setUpcomingInterviews] = useState<Interview[]>([]);

  const meRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (meRef.current && !meRef.current.contains(e.target as Node)) setMeOpen(false);
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!user || user.role === 'ADMIN') {
      setUpcomingInterviews([]);
      return;
    }
    interviewsApi
      .list({ status: 'SCHEDULED', limit: 5 })
      .then((res) => setUpcomingInterviews(res.data || []))
      .catch(() => setUpcomingInterviews([]));
  }, [user]);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition ${
      isActive ? 'bg-white/20 text-white font-semibold' : 'text-white/90 hover:bg-white/12'
    }`;

  return (
    <header className="utt-header sticky top-0 z-40 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Left: Brand + Main Navigation */}
        <div className="flex items-center gap-5 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white font-extrabold text-sm flex items-center justify-center shadow-sm">
              UTT
            </div>
            <div className="text-left leading-tight">
              <div className="font-bold text-base text-white tracking-tight whitespace-nowrap">
                Job<span className="text-[#FDBA74]">UTT</span>
              </div>
              <div className="text-[11px] text-white/75 hidden xl:block whitespace-nowrap">
                Tuyển dụng CNTT · UTT
              </div>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            <NavLink to="/" end className={navClass}>
              Trang chủ
            </NavLink>
            <NavLink to="/jobs" className={navClass}>
              Tìm việc ($facet)
            </NavLink>

            {user?.role === 'CANDIDATE' && (
              <>
                <NavLink to="/candidate/resumes" className={navClass}>
                  Kho CV
                </NavLink>
                <NavLink to="/candidate/applications" className={navClass}>
                  Đơn &amp; Lịch hẹn
                </NavLink>
              </>
            )}

            {user?.role === 'HR' && (
              <NavLink to="/hr" className={navClass}>
                Quản trị Tuyển dụng
              </NavLink>
            )}

            {user?.role === 'ADMIN' && (
              <NavLink to="/admin" className={navClass}>
                Bảng quản trị Admin
              </NavLink>
            )}
          </nav>
        </div>

        {/* Right: Theme Toggle + Bell + Auth / Employer CTA */}
        <div className="flex items-center gap-2 text-xs shrink-0">
          {/* Light / Dark Mode Switch */}
          <button
            type="button"
            onClick={toggleTheme}
            className="px-2.5 py-2 rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-white font-medium cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition"
            title="Chuyển chế độ Sáng / Tối"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            <span className="hidden sm:inline">{theme === 'light' ? 'Tối' : 'Sáng'}</span>
          </button>

          {/* Notification Bell for Interviews */}
          {user && user.role !== 'ADMIN' && (
            <div ref={bellRef} className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                className="relative w-9 h-9 rounded-xl bg-white/12 hover:bg-white/22 flex items-center justify-center text-white cursor-pointer"
                title="Lịch phỏng vấn sắp tới"
              >
                <Bell className="w-4 h-4" />
                {upcomingInterviews.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#F97316] text-white text-[10px] font-bold flex items-center justify-center">
                    {upcomingInterviews.length}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 top-12 w-80 rounded-2xl utt-card shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b utt-divider font-semibold text-xs flex items-center justify-between">
                    <span>📅 Lịch phỏng vấn sắp tới</span>
                    <span className="utt-subtle">{upcomingInterviews.length} lịch</span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y utt-divider text-xs">
                    {upcomingInterviews.length === 0 ? (
                      <div className="p-4 text-center utt-subtle">
                        Chưa có lịch phỏng vấn nào đang hẹn.
                      </div>
                    ) : (
                      upcomingInterviews.map((iv) => {
                        const jobTitle =
                          typeof iv.job_id === 'object' && iv.job_id
                            ? iv.job_id.title
                            : 'Vị trí tuyển dụng';
                        return (
                          <button
                            key={iv._id}
                            type="button"
                            onClick={() => {
                              setBellOpen(false);
                              navigate(
                                user.role === 'HR' ? '/hr' : '/candidate/applications'
                              );
                            }}
                            className="w-full text-left p-3.5 hover:opacity-85 box-utt-orange cursor-pointer"
                          >
                            <div className="font-semibold truncate">{jobTitle}</div>
                            <div className="utt-muted mt-0.5">
                              🕒 {formatDateVn(iv.interview_date)} ({iv.time_slot}) · {iv.mode}
                            </div>
                            {iv.location_or_link && (
                              <div
                                className="truncate mt-0.5 font-medium"
                                style={{ color: 'var(--s-blue-text)' }}
                              >
                                {iv.location_or_link}
                              </div>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Auth Area / Me Dropdown (LinkedIn style) */}
          {!user ? (
            <>
              <Link
                to="/auth"
                className="px-3.5 py-2 rounded-xl hover:bg-white/15 text-white text-left leading-tight whitespace-nowrap"
              >
                <span className="block text-[10px] text-white/80 leading-none">Người tìm việc</span>
                <span className="font-semibold">Đăng nhập / Đăng ký</span>
              </Link>
              <Link
                to="/auth?tab=register&role=HR"
                className="px-3.5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-semibold flex items-center gap-2 whitespace-nowrap shadow-sm transition"
              >
                <Building2 className="w-4 h-4" />
                <span className="text-left leading-tight hidden sm:block">
                  <span className="block text-[10px] font-normal text-white/90 leading-none">
                    Dành cho
                  </span>
                  <span className="block leading-tight">Nhà Tuyển Dụng</span>
                </span>
              </Link>
            </>
          ) : (
            <div ref={meRef} className="relative">
              <button
                type="button"
                onClick={() => setMeOpen((o) => !o)}
                className="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer whitespace-nowrap"
              >
                <span className="w-7 h-7 rounded-full bg-[#FFEDD5] text-[#0B3A70] font-bold flex items-center justify-center">
                  {getInitials(user.full_name)}
                </span>
                <span className="font-semibold hidden md:inline max-w-[130px] truncate">
                  {user.full_name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-white/80" />
              </button>

              {meOpen && (
                <div className="absolute right-0 top-12 w-72 rounded-2xl utt-card shadow-2xl overflow-hidden z-50 text-xs">
                  <div className="p-4 border-b utt-divider flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full btn-utt-blue font-bold text-sm flex items-center justify-center shrink-0">
                      {getInitials(user.full_name)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{user.full_name}</div>
                      <div className="utt-subtle truncate">{user.email}</div>
                      <span className="badge-blue inline-block mt-1 px-2 py-0.2 rounded-full text-[11px] font-semibold">
                        {user.role}
                      </span>
                    </div>
                  </div>

                  <div className="py-1.5 border-b utt-divider">
                    {user.role === 'CANDIDATE' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setMeOpen(false);
                            navigate('/candidate/resumes');
                          }}
                          className="w-full text-left px-4 py-2 hover:opacity-80 flex items-center gap-2.5 cursor-pointer"
                        >
                          <FileText className="w-4 h-4 utt-subtle" />
                          <span>Kho CV &amp; Tạo CV trực tuyến</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setMeOpen(false);
                            navigate('/candidate/applications');
                          }}
                          className="w-full text-left px-4 py-2 hover:opacity-80 flex items-center gap-2.5 cursor-pointer"
                        >
                          <Briefcase className="w-4 h-4 utt-subtle" />
                          <span>Đơn ứng tuyển, Việc đã lưu &amp; Lịch PV</span>
                        </button>
                      </>
                    )}
                    {user.role === 'HR' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMeOpen(false);
                          navigate('/hr');
                        }}
                        className="w-full text-left px-4 py-2 hover:opacity-80 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Building2 className="w-4 h-4 utt-subtle" />
                        <span>Cổng Nhà Tuyển Dụng (HR)</span>
                      </button>
                    )}
                    {user.role === 'ADMIN' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMeOpen(false);
                          navigate('/admin');
                        }}
                        className="w-full text-left px-4 py-2 hover:opacity-80 flex items-center gap-2.5 cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 utt-subtle" />
                        <span>Bảng Quản trị &amp; Thống kê Views</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMeOpen(false);
                        navigate('/profile');
                      }}
                      className="w-full text-left px-4 py-2 hover:opacity-80 flex items-center gap-2.5 cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 utt-subtle" />
                      <span>Hồ sơ tài khoản cá nhân</span>
                    </button>
                  </div>

                  <div className="py-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMeOpen(false);
                        logout();
                        navigate('/');
                      }}
                      className="w-full text-left px-4 py-2 hover:opacity-80 flex items-center gap-2.5 cursor-pointer"
                      style={{ color: 'var(--s-err-text)' }}
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mobile compact nav */}
      <div className="flex lg:hidden items-center justify-around border-t border-white/15 px-2 py-1.5 text-xs text-white/90 overflow-x-auto gap-2">
        <Link to="/" className="px-2 py-1 whitespace-nowrap">
          Trang chủ
        </Link>
        <Link to="/jobs" className="px-2 py-1 whitespace-nowrap">
          Tìm việc
        </Link>
        {user?.role === 'CANDIDATE' && (
          <>
            <Link to="/candidate/resumes" className="px-2 py-1 whitespace-nowrap">
              Kho CV
            </Link>
            <Link to="/candidate/applications" className="px-2 py-1 whitespace-nowrap">
              Đơn &amp; Lịch
            </Link>
          </>
        )}
        {user?.role === 'HR' && (
          <Link to="/hr" className="px-2 py-1 whitespace-nowrap">
            Cổng HR
          </Link>
        )}
        {user?.role === 'ADMIN' && (
          <Link to="/admin" className="px-2 py-1 whitespace-nowrap">
            Admin
          </Link>
        )}
      </div>
    </header>
  );
}
