import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

export interface EmailSendResult {
  sent: boolean;
  mode: 'smtp' | 'ethereal' | 'dev_preview' | 'test' | 'failed';
  preview_url?: string;
}

interface VerificationEmailPayload {
  to: string;
  fullName: string;
  verifyUrl: string;
}

let cachedTransporter: Transporter | null = null;
let cachedMode: 'smtp' | 'ethereal' | null = null;

export function buildVerificationEmailHtml(fullName: string, verifyUrl: string): string {
  const safeName = fullName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Xác nhận địa chỉ Email — JobUTT</title>
</head>
<body style="margin:0;padding:0;background-color:#F8F9FA;font-family:'Segoe UI',Arial,sans-serif;color:#19143C;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E5E7EB;">
          <tr>
            <td style="background:linear-gradient(90deg,#D43D00,#E94B02,#F57234);padding:24px 28px;color:#FFFFFF;">
              <div style="font-size:22px;font-weight:800;letter-spacing:-0.3px;">JobUTT</div>
              <div style="font-size:12px;opacity:0.92;margin-top:4px;">Cổng việc làm trực tuyến</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px;font-size:20px;color:#19143C;">Xác nhận địa chỉ email của bạn</h1>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#374151;">
                Xin chào <strong>${safeName}</strong>,
              </p>
              <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#374151;">
                Cảm ơn bạn đã đăng ký tài khoản tại <strong>JobUTT</strong>. Vui lòng nhấn vào nút bên dưới để xác nhận địa chỉ email và hoàn tất kích hoạt tài khoản của bạn.
              </p>
              <div style="text-align:center;margin:26px 0;">
                <a href="${verifyUrl}" style="display:inline-block;background-color:#E94B02;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:14px;padding:12px 28px;border-radius:10px;">
                  Xác nhận địa chỉ Email
                </a>
              </div>
              <p style="margin:0 0 10px;font-size:12px;line-height:1.6;color:#6B7280;">
                Liên kết có hiệu lực trong vòng <strong>24 giờ</strong>. Nếu nút bấm không hoạt động, hãy sao chép đường dẫn sau vào trình duyệt:
              </p>
              <p style="margin:0 0 18px;font-size:12px;word-break:break-all;background:#FFF5F0;border:1px solid #FFCBB2;border-radius:8px;padding:10px 12px;color:#B53400;">
                ${verifyUrl}
              </p>
              <p style="margin:0;font-size:12px;color:#9CA3AF;">
                Nếu bạn không thực hiện đăng ký này, vui lòng bỏ qua email này.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#19143C;color:#CBD5E1;padding:16px 28px;font-size:11px;text-align:center;border-top:2px solid #E94B02;">
              © 2026 JobUTT — Hệ thống Tuyển dụng &amp; Tìm việc làm trực tuyến
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function getTransporter(): Promise<{
  transporter: Transporter;
  mode: 'smtp' | 'ethereal';
} | null> {
  if (cachedTransporter && cachedMode) {
    return { transporter: cachedTransporter, mode: cachedMode };
  }

  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    cachedTransporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
      connectionTimeout: 8000,
    });
    cachedMode = 'smtp';
    return { transporter: cachedTransporter, mode: 'smtp' };
  }

  if (env.NODE_ENV === 'production') return null;

  // Ở môi trường development chưa cấu hình SMTP thật: tự tạo hộp thư thử nghiệm Ethereal
  try {
    const testAccount = await Promise.race([
      nodemailer.createTestAccount(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Ethereal timeout')), 4500)
      ),
    ]);
    cachedTransporter = nodemailer.createTransport({
      host: testAccount.smtp.host,
      port: testAccount.smtp.port,
      secure: testAccount.smtp.secure,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
      connectionTimeout: 5000,
    });
    cachedMode = 'ethereal';
    return { transporter: cachedTransporter, mode: 'ethereal' };
  } catch {
    return null;
  }
}

export async function sendVerificationEmail(
  payload: VerificationEmailPayload
): Promise<EmailSendResult> {
  if (env.NODE_ENV === 'test') {
    return { sent: true, mode: 'test', preview_url: payload.verifyUrl };
  }

  const subject = '[JobUTT] Xác nhận địa chỉ email tài khoản của bạn';
  const text = `Xin chào ${payload.fullName},\n\nCảm ơn bạn đã đăng ký tài khoản tại JobUTT.\nVui lòng mở đường dẫn sau để xác nhận email (hiệu lực 24 giờ):\n${payload.verifyUrl}\n\nTrân trọng,\nĐội ngũ JobUTT`;
  const html = buildVerificationEmailHtml(payload.fullName, payload.verifyUrl);

  try {
    const transportInfo = await getTransporter();
    if (env.NODE_ENV === 'production' && transportInfo?.mode !== 'smtp') {
      console.error('[mailer] SMTP chưa được cấu hình. Không gửi được thư xác nhận.');
      return { sent: false, mode: 'failed' };
    }
    if (!transportInfo) {
      console.log(`[mailer] Verification link for ${payload.to}: ${payload.verifyUrl}`);
      return {
        sent: true,
        mode: 'dev_preview',
        preview_url: payload.verifyUrl,
      };
    }

    const info = await transportInfo.transporter.sendMail({
      from: env.SMTP_FROM,
      to: payload.to,
      subject,
      text,
      html,
    });

    if (transportInfo.mode === 'ethereal') {
      const etherealUrl = nodemailer.getTestMessageUrl(info) || payload.verifyUrl;
      console.log(`[mailer] Ethereal preview email for ${payload.to}: ${etherealUrl}`);
      return {
        sent: true,
        mode: 'ethereal',
        preview_url: etherealUrl,
      };
    }

    return { sent: true, mode: 'smtp' };
  } catch (err) {
    console.error('[mailer] Không thể gửi email xác nhận', err instanceof Error ? err.name : '');
    if (env.NODE_ENV !== 'production') {
      console.log(`[mailer] Fallback verify URL for ${payload.to}: ${payload.verifyUrl}`);
      return {
        sent: true,
        mode: 'dev_preview',
        preview_url: payload.verifyUrl,
      };
    }
    return { sent: false, mode: 'failed' };
  }
}
