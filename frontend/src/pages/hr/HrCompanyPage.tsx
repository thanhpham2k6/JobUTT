import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Info, Save } from 'lucide-react';
import {
  createCompanyApi,
  getCompanyByIdApi,
  updateCompanyApi,
} from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Company } from '../../types/api';
import { VERIFIED_STATUS_BADGE } from '../../utils/format';

const CITY_SUGGESTIONS = [
  'Hà Nội',
  'TP. Hồ Chí Minh',
  'Đà Nẵng',
  'Hải Phòng',
  'Cần Thơ',
  'Bắc Ninh',
  'Bình Dương',
];

export const HrCompanyPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showSuccess, showError } = useToast();

  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [taxCode, setTaxCode] = useState('');
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [size, setSize] = useState('100-500');
  const [city, setCity] = useState('Hà Nội');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');

  const loadCompany = useCallback(async () => {
    if (!user?.company_id) {
      setCompany(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await getCompanyByIdApi(user.company_id);
      setCompany(data);
      setTaxCode(data.tax_code);
      setName(data.name);
      setLogoUrl(data.logo_url || '');
      setSize(data.size || '');
      setCity(data.city || '');
      setAddress(data.address || '');
      setDescription(data.description || '');
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }, [user?.company_id, showError]);

  useEffect(() => {
    void loadCompany();
  }, [loadCompany]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (company) {
        const res = await updateCompanyApi(company._id, {
          name: name.trim(),
          logo_url: logoUrl.trim(),
          size: size.trim(),
          city: city.trim(),
          address: address.trim(),
          description: description.trim(),
        });
        setCompany(res.data);
        showSuccess(
          'Đã cập nhật hồ sơ công ty — Mongoose Hook tự đồng bộ company_snapshot sang toàn bộ tin đăng!',
          '200 OK · updateMany()'
        );
      } else {
        const res = await createCompanyApi({
          tax_code: taxCode.trim(),
          name: name.trim(),
          logo_url: logoUrl.trim(),
          size: size.trim(),
          city: city.trim(),
          address: address.trim(),
          description: description.trim(),
        });
        setCompany(res.data);
        await refreshUser();
        showSuccess(
          res.message || 'Đăng ký doanh nghiệp thành công (trạng thái PENDING chờ ADMIN duyệt)',
          '201 Created'
        );
      }
    } catch (err) {
      showError(err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-center text-sm text-slate-500">
        Đang tải thông tin doanh nghiệp...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <Building2 className="h-6 w-6 text-tealbrand-600" />
            {company ? 'Hồ sơ Doanh nghiệp của tôi' : 'Đăng ký Hồ sơ Doanh nghiệp'}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Bước 1 quy trình 6 bước: Mã số thuế (<code className="font-mono">tax_code</code>) duy
            nhất toàn hệ thống (Unique Index chặn trùng trả <strong>HTTP 409</strong>).
          </p>
        </div>
        {company && (
          <span
            className={`rounded-full border px-3 py-1 text-xs font-bold ${
              VERIFIED_STATUS_BADGE[company.verified_status].cls
            }`}
          >
            {VERIFIED_STATUS_BADGE[company.verified_status].label}
          </span>
        )}
      </div>

      {/* Mongoose Hook Snapshot Sync Callout */}
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-tealbrand-200 bg-tealbrand-50 p-4 text-xs text-tealbrand-950">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-tealbrand-600" />
        <div>
          <p className="font-bold text-navy-900">
            Cơ chế đồng bộ Extended Reference (Mongoose Post-Hook)
          </p>
          <p className="mt-1 leading-relaxed text-slate-700">
            Khi HR cập nhật <strong>Tên doanh nghiệp</strong>, <strong>Logo URL</strong> hoặc{' '}
            <strong>Thành phố</strong>, hook trên <code className="font-mono">CompanyModel</code>{' '}
            tự động chạy{' '}
            <code className="font-mono">
              JobModel.updateMany(&#123; &quot;company_snapshot.company_id&quot;: id &#125;, ...)
            </code>{' '}
            để đồng bộ tức thời <code className="font-mono">company_snapshot</code> và{' '}
            <code className="font-mono">search_normalized</code> trên mọi tin tuyển dụng thuộc công
            ty.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="card space-y-4 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Mã số thuế (tax_code — Unique) *
            </label>
            <input
              type="text"
              required
              minLength={5}
              disabled={Boolean(company)}
              value={taxCode}
              onChange={(e) => setTaxCode(e.target.value)}
              placeholder="0101234567"
              className="input-base disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Quy mô nhân sự</label>
            <select value={size} onChange={(e) => setSize(e.target.value)} className="input-base">
              <option value="10-50">10-50 nhân viên</option>
              <option value="50-100">50-100 nhân viên</option>
              <option value="100-500">100-500 nhân viên</option>
              <option value="500-1000">500-1000 nhân viên</option>
              <option value="1000+">1000+ nhân viên</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Tên doanh nghiệp (đồng bộ sang company_snapshot.name) *
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Công ty Cổ phần Công nghệ JobUTT"
              className="input-base"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Thành phố (đồng bộ sang company_snapshot.city)
            </label>
            <input
              type="text"
              list="vn-cities"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Hà Nội"
              className="input-base"
            />
            <datalist id="vn-cities">
              {CITY_SUGGESTIONS.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Logo URL (đồng bộ sang company_snapshot.logo_url)
            </label>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://cdn.jobutt.edu.vn/logos/company.png"
              className="input-base"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">Địa chỉ</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="54 Triều Khúc, Thanh Xuân, Hà Nội"
              className="input-base"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Giới thiệu doanh nghiệp
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-base"
            />
          </div>
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          <Save className="h-4 w-4" />
          {saving
            ? 'Đang lưu...'
            : company
              ? 'Lưu thay đổi & Đồng bộ company_snapshot'
              : 'Đăng ký Doanh nghiệp'}
        </button>
      </form>
    </div>
  );
};
