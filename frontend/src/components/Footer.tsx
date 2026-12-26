import React from 'react';
import { Link } from 'react-router-dom';
import { GraduationCap, Users } from 'lucide-react';

const TEAM_MEMBERS = [
  { name: 'Phạm Văn Thanh', role: 'Nhóm trưởng' },
  { name: 'Bùi Văn Thắng', role: 'Thành viên' },
  { name: 'Nguyễn Hữu Trọng', role: 'Thành viên' },
  { name: 'Nguyễn Quang Lương', role: 'Thành viên' },
  { name: 'Vũ Quốc Doanh', role: 'Thành viên' },
];

export const Footer: React.FC = () => {
  return (
    <footer className="mt-12 border-t-2 border-utt-600 bg-navy-800 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-9">
        <div className="grid gap-8 md:grid-cols-12">
          {/* Column 1: Brand & University Info */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <img
                src="/jobutt-logo.png"
                alt="Logo JobUTT"
                className="h-10 w-10 shrink-0 rounded-xl object-contain shadow-sm"
              />
              <div>
                <div className="text-lg font-extrabold tracking-tight text-white">
                  Job<span className="text-utt-400">UTT</span>
                </div>
                <div className="text-xs text-slate-300">
                  Hệ thống Tuyển dụng &amp; Tìm việc làm trực tuyến
                </div>
              </div>
            </div>

            <p className="mt-3.5 text-xs leading-relaxed text-slate-300/90">
              Nền tảng kết nối sinh viên, ứng viên với cộng đồng doanh nghiệp uy tín trên toàn
              quốc. Sản phẩm thuộc <strong className="text-white">Đồ án Học phần Cơ sở dữ liệu (Đề tài 3)</strong>.
            </p>

            <div className="mt-3.5 space-y-1 text-xs text-slate-300">
              <div>
                <span className="text-slate-400">Cơ sở đào tạo:</span>{' '}
                <strong className="text-white">
                  Trường Đại học Công nghệ Giao thông Vận tải (UTT)
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Đơn vị:</span> Khoa Công nghệ thông tin · Lớp{' '}
                <strong className="text-utt-300">75DCHT21</strong>
              </div>
            </div>
          </div>

          {/* Column 2: Lecturer & Team 1 Members */}
          <div className="md:col-span-4">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-utt-300">
                <GraduationCap className="h-4 w-4 shrink-0" />
                Giảng viên hướng dẫn
              </div>
              <div className="mt-1 text-sm font-bold text-white">ThS. Trần Đức Thắng</div>
            </div>

            <div className="mt-4">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-200">
                <Users className="h-3.5 w-3.5 text-utt-400" />
                Nhóm thực hiện — Nhóm 1 (05 thành viên)
              </div>
              <ul className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                {TEAM_MEMBERS.map((member) => (
                  <li key={member.name} className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-utt-400" />
                    <span className="font-medium text-white">{member.name}</span>
                    {member.role === 'Nhóm trưởng' && (
                      <span className="rounded bg-utt-600/30 px-1.5 py-0.5 text-[10px] font-semibold text-utt-200">
                        NT
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Column 3: Quick Links */}
          <div className="md:col-span-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
              Liên kết nhanh
            </h3>
            <ul className="mt-3 space-y-2 text-xs">
              <li>
                <Link
                  to="/"
                  state={{ resetAt: Date.now() }}
                  className="transition hover:text-utt-300"
                >
                  Tìm kiếm việc làm mới nhất
                </Link>
              </li>
              <li>
                <Link to="/?salary=30000000%2B" className="transition hover:text-utt-300">
                  Việc làm mức lương cao
                </Link>
              </li>
              <li>
                <Link to="/?work_mode=REMOTE" className="transition hover:text-utt-300">
                  Việc làm từ xa (Remote)
                </Link>
              </li>
              <li>
                <Link to="/candidate/resumes" className="transition hover:text-utt-300">
                  Tạo &amp; quản lý hồ sơ CV
                </Link>
              </li>
              <li>
                <Link to="/register?role=HR" className="transition hover:text-utt-300">
                  Đăng tuyển &amp; tìm hồ sơ ứng viên
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-7 border-t border-white/10 pt-4 text-center text-[11px] text-slate-400">
          © 2026 <span className="font-semibold text-utt-300">JobUTT</span> — Đồ án Học phần Cơ sở
          dữ liệu · Nhóm 1 (Lớp 75DCHT21) · GVHD:{' '}
          <span className="font-medium text-slate-200">ThS. Trần Đức Thắng</span> · Trường Đại học
          Công nghệ Giao thông Vận tải (UTT)
        </div>
      </div>
    </footer>
  );
};
