import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { KeyRound, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractErrorInfo } from '../api/axiosClient';
import { useResendVerification } from '../hooks/useResendVerification';
import { useToast } from '../context/ToastContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const { resend, resending, verification, reset } = useResendVerification();

  const from = (location.state as { from?: string } | null)?.from;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showSuccess(`Đăng nhập thành công! Chào mừng ${user.full_name}.`);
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
      setNeedsVerification(extractErrorInfo(err).code === 'EMAIL_NOT_VERIFIED');
      showError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="card p-6 sm:p-7">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-utt-600 text-white shadow-sm">
            <LogIn className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-navy-900">Đăng nhập JobUTT</h1>
            <p className="text-xs text-slate-500">
              Đăng nhập để tìm việc làm hoặc quản lý tuyển dụng
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="mb-1 block text-xs font-semibold text-slate-700">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setNeedsVerification(false);
                reset();
              }}
              placeholder="name@example.com"
              className="input-base"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Mật khẩu
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-base"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-utt w-full py-2.5">
            <KeyRound className="h-4 w-4" />
            {submitting ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>

        {needsVerification && (
          <div className="mt-4 space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
            <p>Xác nhận địa chỉ email trước khi đăng nhập.</p>
            <button type="button" disabled={resending} className="btn-secondary"
              onClick={() => resend(email)}>
              {resending ? 'Đang gửi...' : 'Gửi lại email xác nhận'}
            </button>
            {verification?.preview_url && (
              <a href={verification.preview_url} target="_blank" rel="noreferrer"
                className="block font-semibold text-utt-700 underline">
                Mở thư xác nhận mẫu
              </a>
            )}
          </div>
        )}

        <p className="mt-5 text-center text-sm text-slate-600">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="font-semibold text-utt-600 hover:underline">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  );
};
