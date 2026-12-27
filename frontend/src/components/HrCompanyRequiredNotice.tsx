import React from 'react';
import { Link } from 'react-router-dom';

interface HrCompanyRequiredNoticeProps {
  compact?: boolean;
}

export const HrCompanyRequiredNotice: React.FC<HrCompanyRequiredNoticeProps> = ({
  compact = false,
}) => (
  <div className={compact ? 'card p-6 text-center' : 'mx-auto max-w-3xl px-4 py-12 text-center'}>
    <div className={compact ? '' : 'card p-8'}>
      <p className="text-base font-bold text-navy-900">
        Tài khoản HR chưa gắn với doanh nghiệp nào
      </p>
      <p className="mt-1 text-sm text-slate-600">
        Vui lòng tạo hồ sơ doanh nghiệp và chờ Quản trị viên phê duyệt để sử dụng đầy đủ chức năng
        tuyển dụng.
      </p>
      <Link to="/hr/company" className="btn-utt mt-4 inline-flex">
        Tạo hồ sơ doanh nghiệp
      </Link>
    </div>
  </div>
);
