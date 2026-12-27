import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, ExternalLink, Loader2, MailCheck, RefreshCw, XCircle } from 'lucide-react';
import { verifyEmailApi } from '../api/services';
import { extractErrorInfo } from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useResendVerification } from '../hooks/useResendVerification';

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { user, refreshUser } = useAuth();
  const { resend, resending, verification } = useResendVerification();
  const previewUrl = verification?.preview_url;
  const pending = useRef<{ token: string; request: ReturnType<typeof verifyEmailApi> }>();

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(
    token ? 'loading' : 'error'
  );
  const [message, setMessage] = useState<string>(
    token
      ? 'Đang kiểm tra liên kết xác nhận email...'
      : 'Thiếu mã xác nhận trong đường dẫn. Vui lòng kiểm tra lại email của bạn.'
  );

  const [resendEmail, setResendEmail] = useState(user?.email || '');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Thiếu mã xác nhận trong đường dẫn. Vui lòng kiểm tra lại email của bạn.');
      return;
    }
    let cancelled = false;
    setStatus('loading');
    setMessage('Đang kiểm tra liên kết xác nhận email...');

    // StrictMode có thể chạy effect nhiều lần nhưng liên kết chỉ dùng được một lần.
    if (pending.current?.token !== token) {
      pending.current = { token, request: verifyEmailApi(token) };
    }
    pending.current.request
      .then(async (res) => {
        if (cancelled) return;
        setStatus('success');
        setMessage(res.message || 'Xác nhận địa chỉ email thành công!');
        await refreshUser();
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        setMessage(extractErrorInfo(err).message);
      });

    return () => {
      cancelled = true;
    };
  }, [token, refreshUser]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    await resend(resendEmail);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="card p-7 text-center">
        {status === 'loading' && (
          <>
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-utt-50 text-utt-600">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
            <h1 className="text-xl font-bold text-navy-900">Đang xác nhận email</h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>
          </>
        )}

        {status === 'success' && (
          <>
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="text-xl font-bold text-navy-900">Xác nhận email thành công!</h1>
            <p className="mt-2 text-sm text-slate-600">
              Tài khoản của bạn đã được kích hoạt đầy đủ. Bạn có thể bắt đầu tìm kiếm việc làm hoặc
              quản lý tuyển dụng ngay bây giờ.
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Link to="/" className="btn-utt px-5 py-2.5">
                Khám phá việc làm
              </Link>
              {!user && (
                <Link to="/login" className="btn-secondary px-5 py-2.5">
                  Đăng nhập ngay
                </Link>
              )}
            </div>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <XCircle className="h-8 w-8" />
            </div>
            <h1 className="text-xl font-bold text-navy-900">Không thể xác nhận email</h1>
            <p className="mt-2 text-sm text-slate-600">{message}</p>

            <form
              onSubmit={handleResend}
              className="mt-6 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left"
            >
              <label
                htmlFor="verify-resend-email"
                className="block text-xs font-semibold text-slate-700"
              >
                Gửi lại liên kết xác nhận mới
              </label>
              <input
                id="verify-resend-email"
                type="email"
                required
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="Nhập email đã đăng ký"
                className="input-base"
              />
              <button type="submit" disabled={resending} className="btn-utt w-full py-2">
                <RefreshCw className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`} />
                {resending ? 'Đang gửi...' : 'Gửi lại email xác nhận'}
              </button>

              {previewUrl && (
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-utt-200 bg-utt-50 px-3 py-2 text-xs font-semibold text-utt-700 hover:bg-utt-100"
                >
                  <MailCheck className="h-4 w-4" />
                  Mở thư xác nhận mẫu
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </form>

            <Link
              to="/"
              className="mt-4 inline-block text-xs font-semibold text-navy-700 hover:underline"
            >
              Quay về trang chủ
            </Link>
          </>
        )}
      </div>
    </div>
  );
};
