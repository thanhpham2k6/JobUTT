import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, ExternalLink, MailCheck, RefreshCw, UserPlus } from 'lucide-react';
import { resendVerificationApi } from '../api/services';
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
  const [resending, setResending] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>();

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
      setPreviewUrl(payload.email_verification?.preview_url);
      showSuccess('Đăng ký tài khoản thành công! Vui lòng kiểm tra email để xác nhận.');
    } catch (err) {
      showError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!registered) return;
    setResending(true);
    try {
      const res = await resendVerificationApi(registered.user.email);
      setPreviewUrl(res.data.email_verification?.preview_url);
      showSuccess('Đã gửi lại email xác nhận. Vui lòng kiểm tra hộp thư.');
    } catch (err) {
      showError(err);
    } finally {
      setResending(false);
    }
  };

  if (registered) {
    const nextPath = registered.user.role === 'HR' ? '/hr/company' : '/candidate/resumes';
    const isRealSmtp = registered.email_verification?.mode === 'smtp';

    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <div className="card p-7 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-utt-50 text-utt-600">
            <MailCheck className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-bold text-navy-900">Kiểm tra email để xác nhận tài khoản</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Chúng tôi đã gửi liên kết xác nhận đến địa chỉ{' '}
            <strong className="text-navy-900">{registered.user.email}</strong>. Vui lòng mở hộp thư
            (kể cả mục Thư rác) và nhấn vào nút xác nhận trong vòng 24 giờ.
          </p>

          {!isRealSmtp && previewUrl && (
            <div className="mt-4 rounded-xl border border-utt-200 bg-utt-50/70 p-3.5 text-xs text-utt-800">
              <p className="font-semibold">
                Hộp thư xem trước (chưa cấu hình máy chủ SMTP gửi thư thật):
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
              onClick={() => navigate(nextPath, { replace: true })}
              className="btn-primary px-5 py-2.5"
            >
              Tiếp tục vào JobUTT
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={resending}
              onClick={handleResend}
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
