import { Link } from 'react-router-dom';
import { Mail, ShieldCheck, Calendar, Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatDateVn, getInitials } from '../utils/visuals';

export function ProfilePage() {
  const { user } = useAuth();

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center space-y-3">
        <div className="font-bold text-lg">Bạn chưa đăng nhập</div>
        <Link to="/auth" className="inline-block px-5 py-2.5 rounded-full btn-utt-blue text-xs font-bold">
          Đăng nhập ngay
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <div className="utt-card rounded-3xl overflow-hidden">
        <div className="h-32 banner-utt" />
        <div className="px-6 pb-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div
              className="-mt-14 w-24 h-24 rounded-full btn-utt-blue font-bold text-2xl flex items-center justify-center border-4"
              style={{ borderColor: 'var(--s-card)' }}
            >
              {getInitials(user.full_name)}
            </div>
            <div className="flex gap-2 pt-3 text-xs">
              {user.role === 'CANDIDATE' && (
                <Link
                  to="/candidate/resumes"
                  className="px-4 py-2 rounded-full btn-utt-orange font-semibold"
                >
                  📄 Quản lý Kho CV
                </Link>
              )}
              {user.role === 'HR' && (
                <Link to="/hr" className="px-4 py-2 rounded-full btn-utt-orange font-semibold">
                  🏢 Mở Cổng HR
                </Link>
              )}
              {user.role === 'ADMIN' && (
                <Link to="/admin" className="px-4 py-2 rounded-full btn-utt-blue font-semibold">
                  🛡️ Bảng quản trị Admin
                </Link>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold">{user.full_name}</h1>
              <span className="badge-blue text-xs px-2.5 py-0.5 rounded-full font-semibold">
                {user.role}
              </span>
              <span
                className={`${
                  user.status === 'ACTIVE' ? 'badge-ok' : 'badge-err'
                } text-xs px-2.5 py-0.5 rounded-full font-semibold`}
              >
                {user.status}
              </span>
            </div>

            <div className="flex flex-wrap gap-4 text-xs utt-muted pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5" /> {user.email}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" /> Tham gia: {formatDateVn(user.created_at)}
              </span>
              {user.company_id && (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" /> company_id: <code>{user.company_id}</code>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="utt-card rounded-2xl p-5 flex items-start gap-3 text-xs">
        <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" style={{ color: 'var(--s-ok-text)' }} />
        <div className="space-y-1">
          <div className="font-bold text-sm">Bảo mật phiên đăng nhập (JWT &amp; RBAC 2 lớp)</div>
          <p className="utt-muted leading-relaxed">
            Mật khẩu được mã hóa bcryptjs, xác thực bằng Bearer JWT và kiểm soát quyền truy cập dữ
            liệu nghiêm ngặt theo vai trò <strong>{user.role}</strong>.
          </p>
        </div>
      </div>
    </div>
  );
}
