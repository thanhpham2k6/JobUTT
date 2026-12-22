import React, { useState } from 'react';
import { ExternalLink, MailWarning, RefreshCw } from 'lucide-react';
import { resendVerificationApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const EmailVerificationBanner: React.FC = () => {
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const [sending, setSending] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>();

  if (!user || user.email_verified !== false) {
    return null;
  }

  const handleResend = async () => {
    setSending(true);
    try {
      const res = await resendVerificationApi(user.email);
      setPreviewUrl(res.data.email_verification?.preview_url);
      showSuccess(`Đã gửi lại email xác nhận tới ${user.email}.`);
    } catch (err) {
      showError(err);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="border-b border-amber-200 bg-amber-50 text-amber-950">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
        <div className="flex items-center gap-2">
          <MailWarning className="h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Email <strong>{user.email}</strong> chưa được xác nhận. Vui lòng kiểm tra hộp thư để
            hoàn tất kích hoạt tài khoản.
          </span>
        </div>
        <div className="flex items-center gap-2">
          {previewUrl && (
            <a
              href={previewUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-utt-300 bg-white px-2.5 py-1 font-semibold text-utt-700 hover:bg-utt-50"
            >
              Mở thư xác nhận
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <button
            type="button"
            disabled={sending}
            onClick={handleResend}
            className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${sending ? 'animate-spin' : ''}`} />
            {sending ? 'Đang gửi...' : 'Gửi lại email'}
          </button>
        </div>
      </div>
    </div>
  );
};
