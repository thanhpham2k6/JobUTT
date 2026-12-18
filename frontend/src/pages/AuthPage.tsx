import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Building2, LogIn, ShieldCheck, UserPlus, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../api/client';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'login';
  const initialRole = searchParams.get('role') === 'HR' ? 'HR' : 'CANDIDATE';

  const [tab, setTab] = useState<'login' | 'register'>(initialTab);
  const [role, setRole] = useState<'CANDIDATE' | 'HR'>(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const redirectByRole = (r: string) => {
    if (r === 'ADMIN') navigate('/admin');
    else if (r === 'HR') navigate('/hr');
    else navigate('/');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (tab === 'login') {
        const user = await login(email.trim(), password);
        showToast('Đăng nhập thành công', `Chào mừng ${user.full_name} (${user.role})`, 'success');
        redirectByRole(user.role);
      } else {
        const user = await register({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          role,
        });
        showToast('Đăng ký tài khoản thành công', `Đã tạo tài khoản ${user.role}`, 'success');
        redirectByRole(user.role);
      }
    } catch (err) {
      const apiErr = extractApiError(err);
      showToast(
        tab === 'login' ? 'Đăng nhập thất bại' : 'Đăng ký thất bại',
        apiErr.message,
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAccount = (demoEmail: string, demoPass: string) => {
    setTab('login');
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Intro */}
      <div className="lg:col-span-5 banner-utt rounded-3xl p-7 space-y-5">
        <div className="w-11 h-11 rounded-2xl bg-[#F97316] text-white font-extrabold text-sm flex items-center justify-center">
          UTT
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold leading-snug">
            Chào mừng đến với JobUTT
          </h1>
          <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
            Hệ thống tuyển dụng &amp; tìm việc làm trực tuyến xây dựng trên nền tảng{' '}
            <strong>MongoDB 7.0 Replica Set rs0</strong>, RBAC 2 lớp và Multi-document ACID Transaction.
          </p>
        </div>

        <div className="space-y-2 pt-2 border-t border-white/20 text-xs">
          <div className="font-semibold text-[#FDBA74]">Điền nhanh tài khoản kiểm thử:</div>
          <button
            type="button"
            onClick={() => fillDemoAccount('admin@jobutt.edu.vn', 'Admin@123456')}
            className="w-full text-left px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 flex items-center justify-between cursor-pointer transition"
          >
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FDBA74]" />
              <span>Quản trị viên (ADMIN)</span>
            </span>
            <span className="text-white/80">admin@jobutt.edu.vn</span>
          </button>
          <button
            type="button"
            onClick={() => fillDemoAccount('tuyendung@fintechviet.vn', 'MatKhau@123')}
            className="w-full text-left px-3.5 py-2.5 rounded-xl bg-white/12 hover:bg-white/20 flex items-center justify-between cursor-pointer transition"
          >
            <span className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#FDBA74]" />
              <span>Nhà tuyển dụng (HR)</span>
            </span>
            <span className="text-white/80">tuyendung@fintechviet.vn</span>
          </button>
        </div>
      </div>

      {/* Right Form */}
      <div className="lg:col-span-7 utt-card rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="inline-flex rounded-full utt-surface p-1 text-xs">
          <button
            type="button"
            onClick={() => setTab('login')}
            className={`px-5 py-2 rounded-full font-semibold cursor-pointer flex items-center gap-1.5 transition ${
              tab === 'login' ? 'btn-utt-blue' : 'utt-muted'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Đăng nhập</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`px-5 py-2 rounded-full font-semibold cursor-pointer flex items-center gap-1.5 transition ${
              tab === 'register' ? 'btn-utt-orange' : 'utt-muted'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Đăng ký tài khoản</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {tab === 'register' && (
            <>
              <div className="space-y-1.5">
                <label className="font-semibold block">Bạn đăng ký với vai trò nào?</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole('CANDIDATE')}
                    className={`p-3.5 rounded-2xl text-left cursor-pointer transition flex items-center gap-2.5 ${
                      role === 'CANDIDATE' ? 'box-utt-blue font-semibold' : 'utt-surface'
                    }`}
                  >
                    <User className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="font-bold">Ứng viên</div>
                      <div className="utt-subtle text-[11px]">Tìm việc &amp; tạo CV</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('HR')}
                    className={`p-3.5 rounded-2xl text-left cursor-pointer transition flex items-center gap-2.5 ${
                      role === 'HR' ? 'box-utt-orange font-semibold' : 'utt-surface'
                    }`}
                  >
                    <Building2 className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="font-bold">Nhà tuyển dụng</div>
                      <div className="utt-subtle text-[11px]">Đăng tin &amp; duyệt CV</div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold block">Họ và tên *</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="VD: Nguyễn Hữu Trọng"
                  className="w-full px-4 py-2.5 rounded-xl utt-surface text-sm focus:outline-none"
                />
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label className="font-semibold block">Địa chỉ Email *</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full px-4 py-2.5 rounded-xl utt-surface text-sm focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold block">Mật khẩu *</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              className="w-full px-4 py-2.5 rounded-xl utt-surface text-sm focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`w-full py-3 rounded-xl font-bold text-sm cursor-pointer disabled:opacity-60 ${
              tab === 'login' ? 'btn-utt-blue' : 'btn-utt-orange'
            }`}
          >
            {loading
              ? 'Đang xử lý...'
              : tab === 'login'
              ? 'Đăng nhập vào JobUTT'
              : `Tạo tài khoản ${role === 'HR' ? 'Nhà tuyển dụng' : 'Ứng viên'}`}
          </button>
        </form>
      </div>
    </div>
  );
}
