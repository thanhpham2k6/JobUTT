import React, { useCallback, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Lock, ShieldCheck, Unlock, Users, XCircle } from 'lucide-react';
import {
  listCompaniesApi,
  listUsersApi,
  updateUserStatusApi,
  verifyCompanyApi,
} from '../api/services';
import { PaginationBar } from '../components/PaginationBar';
import { useToast } from '../context/ToastContext';
import {
  Company,
  CompanyVerifiedStatus,
  PaginationMeta,
  SafeUser,
  UserRole,
  UserStatus,
} from '../types/api';
import { formatDateVi, VERIFIED_STATUS_BADGE } from '../utils/format';

export const AdminPage: React.FC = () => {
  const { showSuccess, showError } = useToast();
  const [activeTab, setActiveTab] = useState<'companies' | 'users'>('companies');

  // Companies state
  const [companies, setCompanies] = useState<Company[]>([]);
  const [compStatusFilter, setCompStatusFilter] = useState<CompanyVerifiedStatus | ''>('PENDING');
  const [compPage, setCompPage] = useState(1);
  const [compPagination, setCompPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1,
  });
  const [loadingComp, setLoadingComp] = useState(true);

  // Users state
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [userStatusFilter, setUserStatusFilter] = useState<UserStatus | ''>('');
  const [userPage, setUserPage] = useState(1);
  const [userPagination, setUserPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    total: 0,
    total_pages: 1,
  });
  const [loadingUsers, setLoadingUsers] = useState(false);

  const loadCompanies = useCallback(async () => {
    setLoadingComp(true);
    try {
      const res = await listCompaniesApi({
        verified_status: compStatusFilter || undefined,
        page: compPage,
        limit: 10,
      });
      setCompanies(res.items);
      setCompPagination(res.pagination);
    } catch (err) {
      showError(err);
    } finally {
      setLoadingComp(false);
    }
  }, [compStatusFilter, compPage, showError]);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const res = await listUsersApi({
        role: roleFilter || undefined,
        status: userStatusFilter || undefined,
        page: userPage,
        limit: 10,
      });
      setUsers(res.items);
      setUserPagination(res.pagination);
    } catch (err) {
      showError(err);
    } finally {
      setLoadingUsers(false);
    }
  }, [roleFilter, userStatusFilter, userPage, showError]);

  useEffect(() => {
    if (activeTab === 'companies') {
      void loadCompanies();
    } else {
      void loadUsers();
    }
  }, [activeTab, loadCompanies, loadUsers]);

  const handleVerifyCompany = async (
    comp: Company,
    nextStatus: Extract<CompanyVerifiedStatus, 'VERIFIED' | 'REJECTED'>
  ) => {
    try {
      await verifyCompanyApi(comp._id, nextStatus);
      showSuccess(
        `Đã chuyển doanh nghiệp "${comp.name}" sang ${nextStatus}`,
        `200 OK · ${nextStatus}`
      );
      await loadCompanies();
    } catch (err) {
      showError(err);
    }
  };

  const handleToggleUserStatus = async (u: SafeUser) => {
    const nextStatus: UserStatus = u.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
    try {
      await updateUserStatusApi(u._id, nextStatus);
      showSuccess(
        `Đã cập nhật tài khoản ${u.email} sang ${nextStatus}`,
        `200 OK · ${nextStatus}`
      );
      await loadUsers();
    } catch (err) {
      showError(err);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5">
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
          <ShieldCheck className="h-6 w-6 text-tealbrand-600" />
          Quản trị Hệ thống (Chỉ dành cho ADMIN)
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Kiểm duyệt hồ sơ doanh nghiệp (<code className="font-mono">VERIFIED / REJECTED</code>) và
          quản lý trạng thái tài khoản (<code className="font-mono">ACTIVE / LOCKED</code> — chặn
          cả token JWT cũ ngay lập tức).
        </p>
      </div>

      {/* Tabs */}
      <div className="mb-5 flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('companies')}
          className={activeTab === 'companies' ? 'btn-primary' : 'btn-secondary'}
        >
          <Building2 className="h-4 w-4" />
          Kiểm duyệt Doanh nghiệp
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('users')}
          className={activeTab === 'users' ? 'btn-primary' : 'btn-secondary'}
        >
          <Users className="h-4 w-4" />
          Quản lý Tài khoản (Users)
        </button>
      </div>

      {activeTab === 'companies' ? (
        <div className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold text-navy-900">
              Danh sách Doanh nghiệp ({compPagination.total.toLocaleString('vi-VN')})
            </div>
            <select
              value={compStatusFilter}
              onChange={(e) => {
                setCompStatusFilter(e.target.value as CompanyVerifiedStatus | '');
                setCompPage(1);
              }}
              className="input-base !w-52"
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PENDING">Chờ duyệt (PENDING)</option>
              <option value="VERIFIED">Đã duyệt (VERIFIED)</option>
              <option value="REJECTED">Từ chối (REJECTED)</option>
            </select>
          </div>

          {loadingComp ? (
            <div className="py-8 text-center text-sm text-slate-500">Đang tải...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead className="bg-navy-800 uppercase text-white">
                  <tr>
                    <th className="px-3 py-2.5">Mã số thuế</th>
                    <th className="px-3 py-2.5">Tên doanh nghiệp / Địa chỉ</th>
                    <th className="px-3 py-2.5">Thành phố</th>
                    <th className="px-3 py-2.5">Trạng thái</th>
                    <th className="px-3 py-2.5 text-right">Kiểm duyệt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companies.map((c) => {
                    const badge = VERIFIED_STATUS_BADGE[c.verified_status];
                    return (
                      <tr key={c._id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-mono font-bold text-navy-900">
                          {c.tax_code}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-navy-900">{c.name}</div>
                          <div className="text-[11px] text-slate-500">{c.address || '—'}</div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">{c.city || '—'}</td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                          >
                            {c.verified_status}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              disabled={c.verified_status === 'VERIFIED'}
                              onClick={() => handleVerifyCompany(c, 'VERIFIED')}
                              className="btn-teal !px-2.5 !py-1 text-[11px]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Duyệt
                            </button>
                            <button
                              type="button"
                              disabled={c.verified_status === 'REJECTED'}
                              onClick={() => handleVerifyCompany(c, 'REJECTED')}
                              className="btn-danger !px-2.5 !py-1 text-[11px]"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Từ chối
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <PaginationBar pagination={compPagination} onPageChange={(p) => setCompPage(p)} />
        </div>
      ) : (
        <div className="card p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold text-navy-900">
              Danh sách Tài khoản ({userPagination.total.toLocaleString('vi-VN')})
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value as UserRole | '');
                  setUserPage(1);
                }}
                className="input-base !w-40"
              >
                <option value="">Tất cả vai trò</option>
                <option value="CANDIDATE">CANDIDATE</option>
                <option value="HR">HR</option>
                <option value="ADMIN">ADMIN</option>
              </select>
              <select
                value={userStatusFilter}
                onChange={(e) => {
                  setUserStatusFilter(e.target.value as UserStatus | '');
                  setUserPage(1);
                }}
                className="input-base !w-40"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="LOCKED">LOCKED</option>
              </select>
            </div>
          </div>

          {loadingUsers ? (
            <div className="py-8 text-center text-sm text-slate-500">Đang tải...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="bg-navy-800 uppercase text-white">
                  <tr>
                    <th className="px-3 py-2.5">Họ tên / Email</th>
                    <th className="px-3 py-2.5">Vai trò</th>
                    <th className="px-3 py-2.5">Trạng thái</th>
                    <th className="px-3 py-2.5">Ngày tạo</th>
                    <th className="px-3 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u._id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-navy-900">{u.full_name}</div>
                        <div className="font-mono text-[11px] text-slate-500">{u.email}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="rounded bg-navy-50 px-2 py-0.5 font-mono text-[11px] font-bold text-navy-800">
                          {u.role}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            u.status === 'ACTIVE'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{formatDateVi(u.created_at)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(u)}
                          className={
                            u.status === 'ACTIVE'
                              ? 'btn-danger !px-2.5 !py-1 text-[11px]'
                              : 'btn-teal !px-2.5 !py-1 text-[11px]'
                          }
                        >
                          {u.status === 'ACTIVE' ? (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              Khóa (LOCKED)
                            </>
                          ) : (
                            <>
                              <Unlock className="h-3.5 w-3.5" />
                              Mở khóa (ACTIVE)
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <PaginationBar pagination={userPagination} onPageChange={(p) => setUserPage(p)} />
        </div>
      )}
    </div>
  );
};
