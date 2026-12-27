import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, TrendingUp } from 'lucide-react';
import { getHotSkillsApi, getRecruitmentFunnelApi } from '../api/services';
import { HrCompanyRequiredNotice } from '../components/HrCompanyRequiredNotice';
import { PaginationBar } from '../components/PaginationBar';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { HotSkillRow, PaginationMeta, RecruitmentFunnelRow } from '../types/api';
import { formatSalaryVnd } from '../utils/format';

export const AnalyticsPage: React.FC = () => {
  const { user } = useAuth();
  const { showError } = useToast();
  const needsCompany = user?.role === 'HR' && !user.company_id;

  const [funnelRows, setFunnelRows] = useState<RecruitmentFunnelRow[]>([]);
  const [funnelPage, setFunnelPage] = useState(1);
  const [funnelPagination, setFunnelPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1,
  });
  const [hotSkills, setHotSkills] = useState<HotSkillRow[]>([]);
  const [loadingFunnel, setLoadingFunnel] = useState(!needsCompany);
  const [loadingSkills, setLoadingSkills] = useState(true);

  const loadFunnel = useCallback(async () => {
    if (needsCompany) {
      setFunnelRows([]);
      setLoadingFunnel(false);
      return;
    }
    setLoadingFunnel(true);
    try {
      const res = await getRecruitmentFunnelApi({ page: funnelPage, limit: 10 });
      setFunnelRows(res.items);
      setFunnelPagination(res.pagination);
    } catch (err) {
      showError(err, 'Không thể tải dữ liệu phễu tuyển dụng');
    } finally {
      setLoadingFunnel(false);
    }
  }, [needsCompany, funnelPage, showError]);

  const loadHotSkills = useCallback(async () => {
    setLoadingSkills(true);
    try {
      const rows = await getHotSkillsApi(15);
      setHotSkills(rows);
    } catch (err) {
      showError(err, 'Không thể tải dữ liệu kỹ năng nổi bật');
    } finally {
      setLoadingSkills(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadFunnel();
  }, [loadFunnel]);

  useEffect(() => {
    void loadHotSkills();
  }, [loadHotSkills]);

  // Tổng hợp nhanh từ các dòng trang hiện tại để vẽ biểu đồ phễu trực quan
  const funnelTotals = funnelRows.reduce(
    (acc, row) => {
      acc.total += row.total_applications;
      acc.applied += row.by_status.APPLIED || 0;
      acc.screening += row.by_status.SCREENING || 0;
      acc.interview += row.reached_interview_count;
      acc.hired += row.by_status.HIRED || 0;
      return acc;
    },
    { total: 0, applied: 0, screening: 0, interview: 0, hired: 0 }
  );

  const funnelStages = [
    { key: 'Tổng hồ sơ tiếp nhận', value: funnelTotals.total, color: 'bg-navy-800' },
    { key: 'Đang chờ xử lý', value: funnelTotals.applied, color: 'bg-navy-600' },
    { key: 'Đang sàng lọc', value: funnelTotals.screening, color: 'bg-utt-400' },
    {
      key: 'Hồ sơ đã phỏng vấn',
      value: funnelTotals.interview,
      color: 'bg-utt-600',
    },
    { key: 'Trúng tuyển', value: funnelTotals.hired, color: 'bg-emerald-600' },
  ];

  const maxSkillCount = Math.max(1, ...hotSkills.map((s) => s.job_count));

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <BarChart3 className="h-6 w-6 text-utt-600" />
            Thống kê Tuyển dụng &amp; Thị trường Kỹ năng
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Phễu tuyển dụng của <strong>{user?.role === 'ADMIN' ? 'toàn hệ thống' : 'doanh nghiệp của bạn'}</strong>
            {' '}và xu hướng mức lương theo kỹ năng trên thị trường.
          </p>
        </div>
      </div>

      {/* Section 1: Recruitment Funnel Chart & Table */}
      <section className="card mb-6 p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
              <BarChart3 className="h-4 w-4 text-utt-600" />
              Phễu chuyển đổi tuyển dụng
            </h2>
            <p className="text-xs text-slate-500">
              {funnelPagination.total.toLocaleString('vi-VN')} tin tuyển dụng. Mỗi hồ sơ đã phỏng vấn
              được tính một lần, kể cả khi đã hoàn thành nhiều vòng.
            </p>
          </div>
        </div>

        {needsCompany && (
          <div className="mb-4">
            <HrCompanyRequiredNotice compact />
          </div>
        )}

        {/* Visual Funnel Bars */}
        {!needsCompany && !loadingFunnel && funnelRows.length > 0 && (
          <div className="mb-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 text-xs font-bold uppercase tracking-wide text-slate-500">
              Tổng hợp {funnelRows.length} tin trên trang {funnelPagination.page}
            </div>
            <div className="space-y-2.5">
              {funnelStages.map((stage) => {
                const pct =
                  funnelTotals.total > 0
                    ? Math.round((stage.value / funnelTotals.total) * 1000) / 10
                    : 0;
                return (
                  <div key={stage.key}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{stage.key}</span>
                      <span className="font-mono font-bold text-navy-900">
                        {stage.value.toLocaleString('vi-VN')} ({pct}%)
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all ${stage.color}`}
                        style={{ width: `${Math.max(pct, stage.value > 0 ? 3 : 0)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {loadingFunnel ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Đang tải dữ liệu phễu tuyển dụng...
          </div>
        ) : funnelRows.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Chưa có dữ liệu phễu tuyển dụng cho phạm vi hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-navy-800 uppercase text-white">
                <tr>
                  <th className="px-3 py-2.5">Tin tuyển dụng / Doanh nghiệp</th>
                  <th className="px-3 py-2.5 text-right">Tổng đơn</th>
                  <th className="px-3 py-2.5 text-right">Lịch đang chờ</th>
                  <th className="px-3 py-2.5 text-right">Hồ sơ đã PV</th>
                  <th className="px-3 py-2.5 text-right">Trúng tuyển / Chỉ tiêu</th>
                  <th className="px-3 py-2.5 text-right">Tỷ lệ PV (%)</th>
                  <th className="px-3 py-2.5 text-right">Tỷ lệ trúng tuyển (%)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {funnelRows.map((row) => (
                  <tr key={`${row.company_id}-${row.job_id}`} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-navy-900">
                        {row.job_title || row.job_id}
                      </div>
                      <div className="text-[11px] text-slate-500">{row.company_name}</div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-navy-900">
                      {row.total_applications}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                      {row.scheduled_interviews}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-700">
                      {row.reached_interview_count}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700">
                      {row.by_status.HIRED} / {row.hiring_quota}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-utt-700">
                      {row.interview_rate_pct}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-semibold text-emerald-700">
                      {row.hire_rate_pct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <PaginationBar
          pagination={funnelPagination}
          onPageChange={(p) => setFunnelPage(p)}
        />
      </section>

      {/* Section 2: Hot Skills Bar Chart & Avg Salary */}
      <section className="card p-6">
        <div className="mb-4 border-b border-slate-100 pb-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-navy-900">
            <TrendingUp className="h-4 w-4 text-utt-600" />
            Top Kỹ năng được săn đón &amp; Mức lương trung bình
          </h2>
          <p className="text-xs text-slate-500">
            Tổng hợp từ các tin tuyển dụng đang mở trên toàn hệ thống.
          </p>
        </div>

        {loadingSkills ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Đang tải thống kê kỹ năng...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Bar chart */}
            <div className="space-y-2.5">
              {hotSkills.map((item, idx) => {
                const widthPct = Math.round((item.job_count / maxSkillCount) * 100);
                return (
                  <div key={item.skill}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-semibold text-navy-900">
                        <span className="mr-1.5 font-mono text-slate-400">#{idx + 1}</span>
                        {item.display_name}
                      </span>
                      <span className="font-mono text-slate-600">
                        <strong>{item.job_count.toLocaleString('vi-VN')}</strong> tin · TB{' '}
                        <strong className="text-utt-700">
                          {formatSalaryVnd(item.avg_salary)}
                        </strong>
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-navy-800 to-utt-600"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Detailed Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-navy-800 uppercase text-white">
                  <tr>
                    <th className="px-3 py-2.5">Kỹ năng</th>
                    <th className="px-3 py-2.5 text-right">Số tin đang tuyển</th>
                    <th className="px-3 py-2.5 text-right">Lương Min TB</th>
                    <th className="px-3 py-2.5 text-right">Lương Max TB</th>
                    <th className="px-3 py-2.5 text-right">Lương TB</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {hotSkills.map((item) => (
                    <tr key={item.skill} className="hover:bg-slate-50">
                      <td className="px-3 py-2 font-semibold text-navy-900">
                        {item.display_name}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-800">
                        {item.job_count.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-600">
                        {formatSalaryVnd(item.avg_salary_min)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-600">
                        {formatSalaryVnd(item.avg_salary_max)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-utt-700">
                        {formatSalaryVnd(item.avg_salary)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
