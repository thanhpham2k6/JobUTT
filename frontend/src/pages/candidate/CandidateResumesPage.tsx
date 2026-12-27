import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, FileText, Plus, Star, Trash2 } from 'lucide-react';
import {
  createResumeApi,
  deleteResumeApi,
  listMyResumesApi,
  updateResumeApi,
} from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { Resume, ResumeEducation, ResumeExperience } from '../../types/api';
import { formatDateVi, vietnamDateInput } from '../../utils/format';

interface ResumeFormState {
  title: string;
  summary: string;
  skillsText: string;
  is_default: boolean;
  experiences: Array<{
    company: string;
    position: string;
    from: string;
    to: string;
    description: string;
  }>;
  educations: Array<{
    school: string;
    major: string;
    from: string;
    to: string;
    gpa: string;
  }>;
}

const EMPTY_FORM: ResumeFormState = {
  title: '',
  summary: '',
  skillsText: '',
  is_default: true,
  experiences: [],
  educations: [],
};

function toDateInput(iso?: string | null): string {
  if (!iso) return '';
  return vietnamDateInput(iso);
}

export const CandidateResumesPage: React.FC = () => {
  const { showSuccess, showError } = useToast();
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<ResumeFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  const loadResumes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listMyResumesApi({ page: 1, limit: 50 });
      setResumes(res.items);
    } catch (err) {
      showError(err);
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void loadResumes();
  }, [loadResumes]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, is_default: resumes.length === 0 });
    setShowForm(true);
  };

  const openEdit = (r: Resume) => {
    setEditingId(r._id);
    setForm({
      title: r.title,
      summary: r.summary,
      skillsText: r.skills.join(', '),
      is_default: r.is_default,
      experiences: r.experiences.map((e) => ({
        company: e.company,
        position: e.position,
        from: toDateInput(e.from),
        to: toDateInput(e.to),
        description: e.description || '',
      })),
      educations: r.educations.map((ed) => ({
        school: ed.school,
        major: ed.major,
        from: toDateInput(ed.from),
        to: toDateInput(ed.to),
        gpa: ed.gpa !== null && ed.gpa !== undefined ? String(ed.gpa) : '',
      })),
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const skills = form.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const experiences: ResumeExperience[] = form.experiences.map((x) => ({
        company: x.company.trim(),
        position: x.position.trim(),
        from: new Date(x.from).toISOString(),
        to: x.to ? new Date(x.to).toISOString() : null,
        description: x.description.trim(),
      }));

      const educations: ResumeEducation[] = form.educations.map((x) => ({
        school: x.school.trim(),
        major: x.major.trim(),
        from: new Date(x.from).toISOString(),
        to: x.to ? new Date(x.to).toISOString() : null,
        gpa: x.gpa !== '' ? Number(x.gpa) : null,
      }));

      const payload = {
        title: form.title.trim(),
        summary: form.summary.trim(),
        skills,
        experiences,
        educations,
        is_default: form.is_default,
      };

      if (editingId) {
        await updateResumeApi(editingId, payload);
        showSuccess('Đã cập nhật hồ sơ CV thành công');
      } else {
        await createResumeApi(payload);
        showSuccess('Đã tạo phiên bản CV mới thành công');
      }
      setShowForm(false);
      await loadResumes();
    } catch (err) {
      showError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (busyIds[id]) return;
    if (!window.confirm('Xóa CV khỏi danh sách? Các đơn đã nộp vẫn giữ bản CV đã gửi.')) return;
    setBusyIds((prev) => ({ ...prev, [id]: true }));
    try {
      await deleteResumeApi(id);
      showSuccess('Đã xóa hồ sơ CV');
      if (editingId === id) {
        setShowForm(false);
        setEditingId(null);
      }
      await loadResumes();
    } catch (err) {
      showError(err);
    } finally {
      setBusyIds((prev) => ({ ...prev, [id]: false }));
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-navy-900">
            <FileText className="h-6 w-6 text-utt-600" />
            Quản lý Hồ sơ CV
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Tạo và quản lý nhiều phiên bản CV phù hợp cho từng vị trí ứng tuyển.
          </p>
        </div>
        {!(showForm && !editingId) && (
          <button type="button" onClick={openCreate} className="btn-utt">
            <Plus className="h-4 w-4" />
            Tạo phiên bản CV mới
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="card mb-6 border-utt-300 p-6">
          <h2 className="text-base font-bold text-navy-900">
            {editingId ? 'Chỉnh sửa hồ sơ CV' : 'Tạo phiên bản CV mới'}
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="resume-title"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Tiêu đề CV *
              </label>
              <input
                id="resume-title"
                type="text"
                required
                minLength={2}
                maxLength={200}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="VD: CV Fresher Backend Node.js & MongoDB"
                className="input-base"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="resume-summary"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Tóm tắt bản thân
              </label>
              <textarea
                id="resume-summary"
                rows={2}
                maxLength={2000}
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                className="input-base"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="resume-skills"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Kỹ năng (cách nhau bằng dấu phẩy)
              </label>
              <input
                id="resume-skills"
                type="text"
                value={form.skillsText}
                onChange={(e) => setForm({ ...form, skillsText: e.target.value })}
                placeholder="Node.js, TypeScript, MongoDB, Docker"
                className="input-base"
              />
            </div>

            <label
              htmlFor="resume-is-default"
              className="flex items-center gap-2 text-xs font-semibold text-slate-700"
            >
              <input
                id="resume-is-default"
                type="checkbox"
                checked={form.is_default}
                onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-utt-600"
              />
              Đặt làm CV mặc định
            </label>
          </div>

          {/* Experiences */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase text-slate-600">
                Kinh nghiệm làm việc
              </h3>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    experiences: [
                      ...form.experiences,
                      { company: '', position: '', from: '', to: '', description: '' },
                    ],
                  })
                }
                className="text-xs font-semibold text-utt-700 hover:underline"
              >
                + Thêm kinh nghiệm
              </button>
            </div>
            <div className="space-y-3">
              {form.experiences.map((exp, idx) => (
                <div
                  key={idx}
                  className="grid items-end gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4"
                >
                  <input
                    type="text"
                    aria-label={`Tên công ty kinh nghiệm thứ ${idx + 1}`}
                    placeholder="Công ty *"
                    required
                    maxLength={200}
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...form.experiences];
                      next[idx] = { ...exp, company: e.target.value };
                      setForm({ ...form, experiences: next });
                    }}
                    className="input-base"
                  />
                  <input
                    type="text"
                    aria-label={`Vị trí kinh nghiệm thứ ${idx + 1}`}
                    placeholder="Vị trí *"
                    required
                    maxLength={200}
                    value={exp.position}
                    onChange={(e) => {
                      const next = [...form.experiences];
                      next[idx] = { ...exp, position: e.target.value };
                      setForm({ ...form, experiences: next });
                    }}
                    className="input-base"
                  />
                  <label className="text-xs text-slate-600">
                    Từ ngày *
                    <input
                      type="date"
                      required
                      aria-label={`Ngày bắt đầu kinh nghiệm thứ ${idx + 1}`}
                      value={exp.from}
                      onChange={(e) => {
                        const next = [...form.experiences];
                        next[idx] = { ...exp, from: e.target.value };
                        setForm({ ...form, experiences: next });
                      }}
                      className="input-base"
                    />
                  </label>
                  <div className="flex items-end gap-2">
                    <label className="min-w-0 flex-1 text-xs text-slate-600">
                      Đến ngày
                      <input
                        type="date"
                        min={exp.from}
                        aria-label={`Ngày kết thúc kinh nghiệm thứ ${idx + 1}`}
                        value={exp.to}
                        onChange={(e) => {
                          const next = [...form.experiences];
                          next[idx] = { ...exp, to: e.target.value };
                          setForm({ ...form, experiences: next });
                        }}
                        className="input-base"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          experiences: form.experiences.filter((_, i) => i !== idx),
                        })
                      }
                      className="h-10 rounded-lg border border-rose-200 px-2 text-rose-600 hover:bg-rose-50"
                      title="Xóa kinh nghiệm này"
                      aria-label={`Xóa kinh nghiệm thứ ${idx + 1}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    maxLength={2000}
                    aria-label={`Mô tả kinh nghiệm thứ ${idx + 1}`}
                    placeholder="Mô tả công việc và thành tích"
                    value={exp.description}
                    onChange={(e) => {
                      const next = [...form.experiences];
                      next[idx] = { ...exp, description: e.target.value };
                      setForm({ ...form, experiences: next });
                    }}
                    className="input-base sm:col-span-4"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Educations */}
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase text-slate-600">
                Học vấn
              </h3>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    educations: [
                      ...form.educations,
                      { school: '', major: '', from: '', to: '', gpa: '' },
                    ],
                  })
                }
                className="text-xs font-semibold text-utt-700 hover:underline"
              >
                + Thêm học vấn
              </button>
            </div>
            <div className="space-y-3">
              {form.educations.map((edu, idx) => (
                <div
                  key={idx}
                  className="grid items-end gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3 lg:grid-cols-6"
                >
                  <input
                    type="text"
                    aria-label={`Trường học thứ ${idx + 1}`}
                    placeholder="Trường *"
                    required
                    maxLength={200}
                    value={edu.school}
                    onChange={(e) => {
                      const next = [...form.educations];
                      next[idx] = { ...edu, school: e.target.value };
                      setForm({ ...form, educations: next });
                    }}
                    className="input-base"
                  />
                  <input
                    type="text"
                    aria-label={`Chuyên ngành học vấn thứ ${idx + 1}`}
                    placeholder="Chuyên ngành *"
                    required
                    maxLength={200}
                    value={edu.major}
                    onChange={(e) => {
                      const next = [...form.educations];
                      next[idx] = { ...edu, major: e.target.value };
                      setForm({ ...form, educations: next });
                    }}
                    className="input-base"
                  />
                  <label className="text-xs text-slate-600">
                    Từ ngày *
                    <input
                      type="date"
                      required
                      aria-label={`Ngày bắt đầu học vấn thứ ${idx + 1}`}
                      value={edu.from}
                      onChange={(e) => {
                        const next = [...form.educations];
                        next[idx] = { ...edu, from: e.target.value };
                        setForm({ ...form, educations: next });
                      }}
                      className="input-base"
                    />
                  </label>
                  <label className="text-xs text-slate-600">
                    Đến ngày
                    <input
                      type="date"
                      min={edu.from}
                      aria-label={`Ngày kết thúc học vấn thứ ${idx + 1}`}
                      value={edu.to}
                      onChange={(e) => {
                        const next = [...form.educations];
                        next[idx] = { ...edu, to: e.target.value };
                        setForm({ ...form, educations: next });
                      }}
                      className="input-base"
                    />
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="4"
                    aria-label={`Điểm GPA học vấn thứ ${idx + 1}`}
                    placeholder="GPA (0–4)"
                    value={edu.gpa}
                    onChange={(e) => {
                      const next = [...form.educations];
                      next[idx] = { ...edu, gpa: e.target.value };
                      setForm({ ...form, educations: next });
                    }}
                    className="input-base"
                  />
                  <button
                    type="button"
                    aria-label={`Xóa học vấn thứ ${idx + 1}`}
                    onClick={() =>
                      setForm({
                        ...form,
                        educations: form.educations.filter((_, i) => i !== idx),
                      })
                    }
                    className="btn-secondary !border-rose-200 !text-rose-600 hover:!bg-rose-50"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Đang lưu...' : editingId ? 'Lưu cập nhật' : 'Tạo CV'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">
              Hủy
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card p-8 text-center text-sm text-slate-500">Đang tải danh sách CV...</div>
      ) : resumes.length === 0 ? (
        !showForm && (
          <div className="card p-10 text-center">
            <p className="text-sm font-semibold text-slate-700">Bạn chưa có phiên bản CV nào.</p>
            <button type="button" onClick={openCreate} className="btn-utt mt-3">
              Tạo CV đầu tiên
            </button>
          </div>
        )
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {resumes.map((r) => (
            <div key={r._id} className="card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-navy-900">{r.title}</h3>
                      {r.is_default && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                          Mặc định
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{r.summary || 'Chưa có tóm tắt'}</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {r.skills.map((s) => (
                    <span
                      key={s}
                      className="rounded-md bg-utt-50 px-2 py-0.5 text-[11px] font-semibold text-utt-700"
                    >
                      {s}
                    </span>
                  ))}
                </div>

                {r.experiences.length > 0 && (
                  <div className="mt-3 border-t border-slate-100 pt-2.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Kinh nghiệm:</span>{' '}
                    {r.experiences.map((e) => `${e.position} @ ${e.company}`).join(' · ')}
                  </div>
                )}
                {r.educations.length > 0 && (
                  <div className="mt-1.5 text-xs text-slate-600">
                    <span className="font-semibold text-slate-800">Học vấn:</span>{' '}
                    {r.educations
                      .map((ed) => `${ed.school} (${ed.major}${ed.gpa != null ? `, GPA ${ed.gpa}` : ''})`)
                      .join(' · ')}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="text-[11px] text-slate-400">
                  Cập nhật: {formatDateVi(r.updated_at)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(r)}
                    className="btn-secondary !px-3 !py-1.5 text-xs"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Sửa
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyIds[r._id])}
                    onClick={() => handleDelete(r._id)}
                    className="btn-secondary !border-rose-200 !px-3 !py-1.5 text-xs !text-rose-600 hover:!bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Xóa
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
