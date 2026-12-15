import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, LogIn, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const DEMO_ACCOUNTS = [
  {
    label: 'ADMIN mặc định',
    role: 'ADMIN',
    email: 'admin@jobutt.edu.vn',
    password: 'Admin@123456',
    desc: 'Duyệt doanh nghiệp, khóa/mở tài khoản, xem toàn bộ 2 Views',
  },
  {
    label: 'HR mẫu (VERIFIED · 48 tin, 76 đơn)',
    role: 'HR',
    email: 'hr2@jobutt-seed.vn',
    password: 'SeedPass@123',
    desc: 'Quản lý công ty, đăng tin, đặt lịch PV & chốt HIRED',
  },
  {
    label: 'Ứng viên mẫu (2 CV, 2 đơn)',
    role: 'CANDIDATE',
    email: 'candidate2@jobutt-seed.vn',
    password: 'SeedPass@123',
    desc: 'Quản lý CV đa phiên bản, lưu tin, nộp đơn ACID & theo dõi PV',
  },
  {
    label: 'Tài khoản bị khóa (Test HTTP 403)',
    role: 'LOCKED',
    email: 'hr1@jobutt-seed.vn',
    password: 'SeedPass@123',
    desc: 'Kiểm chứng RBAC chặn đăng nhập trả HTTP 403 ACCOUNT_LOCKED',
  },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showSuccess(`Đăng nhập thành công (${user.full_name})`, `200 OK · ${user.role}`);
      if (from) {
        navigate(from, { replace: true });
      } else if (user.role === 'ADMIN') {
        navigate('/admin', { replace: true });
      } else if (user.role === 'HR') {
        navigate('/hr/jobs', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      showError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <div className="grid gap-6 md:grid-cols-5">
        <div className="card p-6 md:col-span-3">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-800 text-white">
              <LogIn className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-navy-900">Đăng nhập JobUTT</h1>
              <p className="text-xs text-slate-500">
                Xác thực JWT & Phân quyền RBAC 2 lớp (CANDIDATE / HR / ADMIN)
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@jobutt.edu.vn"
                className="input-base"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Mật khẩu</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-base"
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            Chưa có tài khoản?{' '}
            <Link to="/register" className="font-semibold text-tealbrand-700 hover:underline">
              Đăng ký ngay (CANDIDATE / HR)
            </Link>
          </p>
        </div>

        <div className="card border-tealbrand-200 bg-tealbrand-50/50 p-5 md:col-span-2">
          <div className="mb-3 flex items-center gap-2 text-navy-900">
            <Sparkles className="h-4 w-4 text-tealbrand-600" />
            <h2 className="text-sm font-bold">Tài khoản Demo nhanh</h2>
          </div>
          <p className="mb-3 text-xs text-slate-600">
            Bấm để điền nhanh thông tin tài khoản có sẵn trên cụm <strong>jobutt_db</strong>:
          </p>

          <div className="space-y-2.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword(acc.password);
                }}
                className="w-full rounded-lg border border-slate-200 bg-white p-3 text-left transition hover:border-tealbrand-500 hover:shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-navy-900">{acc.label}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold text-white ${
                      acc.role === 'LOCKED' ? 'bg-rose-600' : 'bg-navy-800'
                    }`}
                  >
                    {acc.role}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[11px] text-tealbrand-700">
                  {acc.email} / {acc.password}
                </div>
                <p className="mt-1 text-[11px] text-slate-500">{acc.desc}</p>
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-[11px] text-slate-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" />
            <span>
              Nếu tài khoản bị ADMIN chuyển sang <code className="font-mono">LOCKED</code>, API sẽ
              trả <strong>HTTP 403 ACCOUNT_LOCKED</strong>.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
