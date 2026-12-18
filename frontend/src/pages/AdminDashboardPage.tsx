import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Building2, CheckCircle2, Lock, Unlock, Users, XCircle } from 'lucide-react';
import { analyticsApi, companiesApi, usersApi } from '../api/endpoints';
import { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import type { Company, FunnelItem, HotSkillItem, User } from '../types/api';

type AdminTab = 'analytics' | 'companies' | 'users';

export function AdminDashboardPage() {
  const { showToast } = useToast();
  const [tab, setTab] = useState<AdminTab>('analytics');

  const [funnel, setFunnel] = useState<FunnelItem[]>([]);
  const [hotSkills, setHotSkills] = useState<HotSkillItem[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [funnelRes, skillsRes, compRes, usersRes] = await Promise.all([
        analyticsApi.funnel({ limit: 15 }),
        analyticsApi.hotSkills({ limit: 10 }),
        companiesApi.list({ limit: 30 }),
        usersApi.list({ limit: 30 }),
      ]);
      setFunnel(funnelRes.data || []);
      setHotSkills(skillsRes || []);
      setCompanies(compRes.data || []);
      setUsers(usersRes.data || []);
    } catch (err) {
      showToast('Không tải được dữ liệu Admin', extractApiError(err).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleVerifyCompany = async (id: string, status: 'VERIFIED' | 'REJECTED') => {
    try {
      const res = await companiesApi.verify(id, status);
      showToast(`Đã cập nhật ${status}`, res.message, 'success');
      await loadData();
    } catch (err) {
      showToast('Lỗi duyệt doanh nghiệp', extractApiError(err).message, 'error');
    }
  };

  const handleToggleUserStatus = async (u: User) => {
    const next = u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    try {
      const res = await usersApi.updateStatus(u._id, next);
      showToast(`Đã chuyển tài khoản sang ${next}`, res.message, 'success');
      await loadData();
    } catch (err) {
      showToast('Lỗi cập nhật tài khoản', extractApiError(err).message, 'error');
    }
  };

  // Aggregate total funnel counts across jobs for overview chart
  const funnelSummary = [
    {
      stage: 'APPLIED',
      count: funnel.reduce((s, f) => s + (f.by_status?.APPLIED || 0), 0),
    },
    {
      stage: 'SCREENING',
      count: funnel.reduce((s, f) => s + (f.by_status?.SCREENING || 0), 0),
    },
    {
      stage: 'INTERVIEW',
      count: funnel.reduce((s, f) => s + (f.by_status?.INTERVIEW || 0), 0),
    },
    {
      stage: 'OFFER',
      count: funnel.reduce((s, f) => s + (f.by_status?.OFFER || 0), 0),
    },
    {
      stage: 'HIRED',
      count: funnel.reduce((s, f) => s + (f.by_status?.HIRED || 0), 0),
    },
  ];

  const hotSkillsChart = hotSkills.map((s) => ({
    name: s.display_name,
    jobs: s.job_count,
    avgSalaryM: Math.round((s.avg_salary || 0) / 1_000_000),
  }));

  const pendingCount = companies.filter((c) => c.verified_status === 'PENDING').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="utt-card rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">🛡️ Bảng Quản trị Hệ thống JobUTT (ADMIN)</h1>
          <p className="text-xs utt-muted mt-0.5">
            Đọc thống kê từ 2 Read-only Views qua <code>jobutt_report_ro</code> · Xác thực Doanh
            nghiệp &amp; Quản lý Tài khoản
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className={`utt-pill px-4 py-2 rounded-full font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
              tab === 'analytics' ? 'active' : ''
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" /> Thống kê Views
          </button>
          <button
            type="button"
            onClick={() => setTab('companies')}
            className={`utt-pill px-4 py-2 rounded-full font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
              tab === 'companies' ? 'active' : ''
            }`}
          >
            <Building2 className="w-3.5 h-3.5" /> Doanh nghiệp ({pendingCount} chờ duyệt)
          </button>
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`utt-pill px-4 py-2 rounded-full font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
              tab === 'users' ? 'active' : ''
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Tài khoản ({users.length})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="utt-card rounded-2xl p-10 text-center text-xs utt-subtle">
          Đang tải thống kê từ MongoDB Views...
        </div>
      ) : tab === 'analytics' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="utt-card rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="font-bold text-sm">
                Phễu tuyển dụng (<code>v_recruitment_funnel</code>)
              </h2>
              <p className="text-xs utt-subtle">Tổng hợp theo trạng thái đơn ứng tuyển</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={funnelSummary}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="stage" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" name="Số đơn" fill="#14539A" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="utt-card rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="font-bold text-sm">
                Top Kỹ năng Hot &amp; Lương TB (<code>v_hot_skills_stats</code>)
              </h2>
              <p className="text-xs utt-subtle">Số tin đang mở &amp; mức lương trung bình (triệu VNĐ)</p>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hotSkillsChart}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" fontSize={11} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="jobs" name="Số tin tuyển" fill="#F97316" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : tab === 'companies' ? (
        <div className="space-y-3 text-xs">
          {companies.length === 0 ? (
            <div className="utt-card rounded-2xl p-8 text-center utt-subtle">
              Chưa có doanh nghiệp nào đăng ký.
            </div>
          ) : (
            companies.map((c) => (
              <div
                key={c._id}
                className="utt-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="font-bold text-sm">{c.name}</div>
                  <div className="utt-muted">
                    MST: <strong>{c.tax_code}</strong> · 📍 {c.city || '—'} · {c.address || '—'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`${
                      c.verified_status === 'VERIFIED'
                        ? 'badge-ok'
                        : c.verified_status === 'REJECTED'
                        ? 'badge-err'
                        : 'badge-orange'
                    } px-2.5 py-0.5 rounded-full font-semibold`}
                  >
                    {c.verified_status}
                  </span>
                  {c.verified_status !== 'VERIFIED' && (
                    <button
                      type="button"
                      onClick={() => handleVerifyCompany(c._id, 'VERIFIED')}
                      className="px-3 py-1.5 rounded-full badge-ok font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Duyệt VERIFIED
                    </button>
                  )}
                  {c.verified_status !== 'REJECTED' && (
                    <button
                      type="button"
                      onClick={() => handleVerifyCompany(c._id, 'REJECTED')}
                      className="px-3 py-1.5 rounded-full badge-err font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" /> Từ chối
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="utt-card rounded-2xl divide-y utt-divider text-xs">
          {users.map((u) => (
            <div
              key={u._id}
              className="p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="font-bold text-sm">{u.full_name}</div>
                <div className="utt-muted">
                  {u.email} · Vai trò: <strong>{u.role}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`${
                    u.status === 'ACTIVE' ? 'badge-ok' : 'badge-err'
                  } px-2.5 py-0.5 rounded-full font-semibold`}
                >
                  {u.status}
                </span>
                {u.role !== 'ADMIN' && (
                  <button
                    type="button"
                    onClick={() => handleToggleUserStatus(u)}
                    className="px-3 py-1.5 rounded-full utt-surface font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    {u.status === 'ACTIVE' ? (
                      <>
                        <Lock className="w-3.5 h-3.5" /> Khóa
                      </>
                    ) : (
                      <>
                        <Unlock className="w-3.5 h-3.5" /> Mở khóa
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
