import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ExternalLink, MailCheck, RefreshCw, UserPlus } from 'lucide-react';
import { useResendVerification } from '../hooks/useResendVerification';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AuthPayload } from '../types/api';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole: 'CANDIDATE' | 'HR' =
    searchParams.get('role')?.toUpperCase() === 'HR' ? 'HR' : 'CANDIDATE';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'CANDIDATE' | 'HR'>(initialRole);
  const [submitting, setSubmitting] = useState(false);
  const [registered, setRegistered] = useState<AuthPayload | null>(null);
  const { resend, resending, verification } = useResendVerification();

  useEffect(() => {
    const paramRole = searchParams.get('role')?.toUpperCase();
    if (paramRole === 'HR' || paramRole === 'CANDIDATE') {
      setRole(paramRole);
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = await register({
        full_name: fullName,
        email,
        password,
        role,
      });
      setRegistered(payload);
      setPassword('');
      showSuccess('Đã tạo tài khoản JobUTT.');
    } catch (err) {
      showError(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (registered) {
    const nextPath = registered.user.role === 'HR' ? '/hr/company' : '/candidate/resumes';
    const delivery = verification ?? registered.email_verification;
    const previewUrl = delivery?.preview_url;

    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="card p-7 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-utt-50 text-utt-600">
            <MailCheck className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-bold text-navy-900">
            {delivery?.sent ? 'Xác nhận địa chỉ email' : 'Chưa gửi được email xác nhận'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Đã tạo tài khoản cho <strong className="text-navy-900">{registered.user.email}</strong>.
            {!delivery?.sent
              ? ' Vui lòng chọn “Gửi lại email” sau ít phút.'
              : !previewUrl && ' Vui lòng mở liên kết xác nhận trong hộp thư, kể cả mục thư rác.'}
            {!registered.access_token && ' Bạn cần xác nhận email trước khi đăng nhập.'}
          </p>

          {previewUrl && (
            <div className="mt-4 rounded-xl border border-utt-200 bg-utt-50/70 p-3.5 text-xs text-utt-800">
              <p className="font-semibold">
                Đây là thư mẫu dùng cho môi trường thử nghiệm.
              </p>
              <a
                href={previewUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-utt-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-utt-700"
              >
                Mở thư xác nhận
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => navigate(registered.access_token ? nextPath : '/login', { replace: true })}
              className="btn-primary px-5 py-2.5"
            >
              {registered.access_token ? 'Tiếp tục vào JobUTT' : 'Đến trang đăng nhập'}
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={resending}
              onClick={() => resend(registered.user.email)}
              className="btn-secondary px-4 py-2.5"
            >
              <RefreshCw className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`} />
              {resending ? 'Đang gửi lại...' : 'Gửi lại email'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <div className="card p-6 sm:p-7">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-utt-600 text-white">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-navy-900">Đăng ký tài khoản JobUTT</h1>
            <p className="text-xs text-slate-500">
              Tạo tài khoản mới để bắt đầu tìm việc hoặc tuyển dụng nhân sự
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div
              id="register-role-label"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Bạn đăng ký với vai trò
            </div>
            <div
              role="radiogroup"
              aria-labelledby="register-role-label"
              className="grid grid-cols-2 gap-2.5"
            >
              <button
                type="button"
                aria-pressed={role === 'CANDIDATE'}
                onClick={() => setRole('CANDIDATE')}
                className={`rounded-lg border p-3 text-left transition ${
                  role === 'CANDIDATE'
                    ? 'border-utt-600 bg-utt-50 text-navy-900 ring-2 ring-utt-500/20'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold">Ứng viên</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Tạo CV, lưu tin, nộp hồ sơ
                </div>
              </button>
              <button
                type="button"
                aria-pressed={role === 'HR'}
                onClick={() => setRole('HR')}
                className={`rounded-lg border p-3 text-left transition ${
                  role === 'HR'
                    ? 'border-utt-600 bg-utt-50 text-navy-900 ring-2 ring-utt-500/20'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold">Nhà tuyển dụng</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Đăng ký công ty, đăng tin, duyệt đơn
                </div>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="register-full-name"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Họ và tên
            </label>
            <input
              id="register-full-name"
              type="text"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nguyễn Văn An"
              className="input-base"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Email
            </label>
            <input
              id="register-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ungvien@utt.edu.vn"
              className="input-base"
            />
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <input
              id="register-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-base"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-utt w-full py-2.5">
            {submitting ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-semibold text-utt-600 hover:underline">
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    </div>
  );
};
