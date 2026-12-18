import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { showSuccess, showError } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'CANDIDATE' | 'HR'>('CANDIDATE');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await register({
        full_name: fullName,
        email,
        password,
        role,
      });
      showSuccess('Đăng ký tài khoản thành công', `201 Created · ${user.role}`);
      navigate(user.role === 'HR' ? '/hr/company' : '/candidate/resumes', { replace: true });
    } catch (err) {
      showError(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <div className="card p-6">
        <div className="mb-5 flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-tealbrand-600 text-white">
            <UserPlus className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-navy-900">Đăng ký tài khoản JobUTT</h1>
            <p className="text-xs text-slate-500">
              Email được bảo vệ bởi Unique Index (trùng trả HTTP 409 E11000)
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Vai trò</label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRole('CANDIDATE')}
                className={`rounded-lg border p-3 text-left transition ${
                  role === 'CANDIDATE'
                    ? 'border-tealbrand-600 bg-tealbrand-50 text-navy-900 ring-2 ring-tealbrand-500/20'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold">Ứng viên (CANDIDATE)</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Tạo CV, lưu tin, nộp hồ sơ
                </div>
              </button>
              <button
                type="button"
                onClick={() => setRole('HR')}
                className={`rounded-lg border p-3 text-left transition ${
                  role === 'HR'
                    ? 'border-tealbrand-600 bg-tealbrand-50 text-navy-900 ring-2 ring-tealbrand-500/20'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold">Nhà tuyển dụng (HR)</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  Đăng ký công ty, đăng tin, duyệt đơn
                </div>
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              * Tài khoản <code className="font-mono">ADMIN</code> chỉ được cấp từ phía hệ thống (không
              cho phép tự đăng ký qua API công khai).
            </p>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Họ và tên</label>
            <input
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
            <label className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="ungvien@utt.edu.vn"
              className="input-base"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mật khẩu (tối thiểu 6 ký tự)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-base"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-teal w-full py-2.5">
            {submitting ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-semibold text-navy-800 hover:underline">
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    </div>
  );
};
