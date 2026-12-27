import { useCallback, useState } from 'react';
import { resendVerificationApi } from '../api/services';
import { useToast } from '../context/ToastContext';
import type { EmailVerificationInfo } from '../types/api';

export function useResendVerification() {
  const { showSuccess, showError } = useToast();
  const [resending, setResending] = useState(false);
  const [verification, setVerification] = useState<EmailVerificationInfo>();

  const reset = useCallback(() => {
    setVerification(undefined);
  }, []);

  const resend = async (email: string) => {
    if (resending || !email.trim()) return;
    setResending(true);
    try {
      const res = await resendVerificationApi(email.trim());
      const result = res.data.email_verification;
      setVerification(result);
      if (!result.sent) {
        showError(new Error('Chưa gửi được email xác nhận. Vui lòng thử lại sau.'));
      } else {
        showSuccess(result.preview_url ? 'Đã tạo thư xác nhận mẫu.' : 'Đã gửi lại email xác nhận.');
      }
    } catch (err) {
      showError(err);
    } finally {
      setResending(false);
    }
  };

  return { resend, resending, verification, reset };
}
