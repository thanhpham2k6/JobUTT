import { useCallback, useEffect, useState } from 'react';
import { FileText, Plus, Star, Trash2, Save } from 'lucide-react';
import { resumesApi } from '../api/endpoints';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Resume, ResumeEducation, ResumeExperience } from '../types/api';

const EMPTY_EDU: ResumeEducation = {
  school: 'ĐH Công nghệ Giao thông Vận tải (UTT)',
  major: 'Hệ thống Thông tin',
  from: '2023-09-01',
  to: '2027-06-01',
  gpa: 3.5,
};

const EMPTY_EXP: ResumeExperience = {
  company: 'Dự án JobUTT',
  position: 'Backend / Fullstack Developer',
  from: '2026-01-01',
  to: null,
  description: 'Thiết kế lược đồ MongoDB 7 Collection, REST API Express + TypeScript và giao diện React.',
};

export function CandidateResumesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [skillsText, setSkillsText] = useState('Node.js, MongoDB, TypeScript, React');
  const [isDefault, setIsDefault] = useState(true);
  const [educations, setEducations] = useState<ResumeEducation[]>([EMPTY_EDU]);
  const [experiences, setExperiences] = useState<ResumeExperience[]>([EMPTY_EXP]);

  const loadFormFromResume = (r: Resume) => {
    setEditingId(r._id);
    setTitle(r.title);
    setSummary(r.summary || '');
    setSkillsText((r.skills || []).join(', '));
    setIsDefault(Boolean(r.is_default));
    setEducations(
      r.educations?.length
        ? r.educations.map((e) => ({
            ...e,
            from: e.from ? String(e.from).slice(0, 10) : '2023-09-01',
            to: e.to ? String(e.to).slice(0, 10) : null,
          }))
        : [EMPTY_EDU]
    );
    setExperiences(
      r.experiences?.length
        ? r.experiences.map((ex) => ({
            ...ex,
            from: ex.from ? String(ex.from).slice(0, 10) : '2026-01-01',
            to: ex.to ? String(ex.to).slice(0, 10) : null,
          }))
        : [EMPTY_EXP]
    );
  };

  const resetForNew = () => {
    setEditingId(null);
    setTitle('CV Backend Node.js & MongoDB');
    setSummary(
      'Sinh viên năm 4 ĐH Công nghệ GTVT (UTT), có kinh nghiệm thiết kế MongoDB Replica Set và REST API TypeScript.'
    );
    setSkillsText('Node.js, MongoDB, TypeScript, Docker');
    setIsDefault(resumes.length === 0);
    setEducations([{ ...EMPTY_EDU }]);
    setExperiences([{ ...EMPTY_EXP }]);
  };

  const fetchResumes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await resumesApi.listMine({ limit: 20 });
      const list = res.data || [];
      setResumes(list);
      if (list.length > 0 && !editingId) {
        loadFormFromResume(list.find((r) => r.is_default) || list[0]);
      } else if (list.length === 0) {
        resetForNew();
      }
    } catch (err) {
      showToast('Không tải được danh sách CV', extractApiError(err).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [editingId, showToast]);

  useEffect(() => {
    void fetchResumes();
  }, [fetchResumes]);

  const parsedSkills = skillsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: title.trim(),
      summary: summary.trim(),
      skills: parsedSkills,
      educations: educations.filter((ed) => ed.school.trim() && ed.major.trim()),
      experiences: experiences.filter((ex) => ex.company.trim() && ex.position.trim()),
      is_default: isDefault,
    };

    try {
      if (editingId) {
        const res = await resumesApi.update(editingId, payload);
        showToast('Đã cập nhật CV', res.message, 'success');
      } else {
        const res = await resumesApi.create(payload);
        setEditingId(res.data._id);
        showToast('Đã tạo phiên bản CV mới', res.message, 'success');
      }
      await fetchResumes();
    } catch (err) {
      showToast('Lỗi lưu CV', extractApiError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await resumesApi.remove(id);
      showToast('Đã xóa phiên bản CV', undefined, 'info');
      setEditingId(null);
      await fetchResumes();
    } catch (err) {
      showToast('Không thể xóa CV', extractApiError(err).message, 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Multi-version CV Switcher Bar */}
      <div className="utt-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold mr-1">Kho CV đa phiên bản ({resumes.length}):</span>
          {loading ? (
            <span className="utt-subtle">Đang tải...</span>
          ) : (
            resumes.map((r) => (
              <button
                key={r._id}
                type="button"
                onClick={() => loadFormFromResume(r)}
                className={`utt-pill px-3.5 py-1.5 rounded-full cursor-pointer inline-flex items-center gap-1.5 ${
                  editingId === r._id ? 'active' : ''
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{r.title}</span>
                {r.is_default && <Star className="w-3 h-3 fill-current" />}
              </button>
            ))
          )}
        </div>
        <button
          type="button"
          onClick={resetForNew}
          className="px-4 py-2 rounded-full btn-utt-orange text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Tạo phiên bản CV mới
        </button>
      </div>

      {/* Split Editor (Left) & Live Preview (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-6 utt-card rounded-2xl p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b utt-divider pb-3">
            <div>
              <h1 className="font-bold text-base">
                {editingId ? 'Chỉnh sửa CV cấu trúc' : 'Tạo CV mới (Embedding MongoDB)'}
              </h1>
              <p className="utt-subtle mt-0.5">
                Khớp chuẩn 100% <code>$jsonSchema</code> của collection <code>resumes</code>
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => handleDelete(editingId)}
                className="px-3 py-1.5 rounded-full badge-err font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Xóa
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold block">Tiêu đề CV *</label>
            <input
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: CV Backend Node.js & MongoDB"
              className="w-full px-3.5 py-2 rounded-xl utt-surface text-sm focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold block">Tóm tắt năng lực &amp; mục tiêu</label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl utt-surface leading-relaxed focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="font-semibold block">Kỹ năng (ngăn cách bằng dấu phẩy)</label>
            <input
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Node.js, MongoDB, TypeScript, Docker"
              className="w-full px-3.5 py-2 rounded-xl utt-surface focus:outline-none"
            />
          </div>

          {/* Education */}
          <div className="p-4 rounded-2xl utt-surface space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="font-semibold">🎓 Học vấn (<code>educations[]</code>)</div>
              <button
                type="button"
                onClick={() => setEducations((prev) => [...prev, { ...EMPTY_EDU, school: '', major: '' }])}
                className="px-2.5 py-1 rounded-full badge-blue font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Thêm học vấn
              </button>
            </div>
            {educations.map((ed, idx) => (
              <div key={idx} className="space-y-2 p-3 rounded-xl utt-card">
                <div className="grid grid-cols-12 gap-2">
                  <input
                    value={ed.school}
                    onChange={(e) => {
                      const next = [...educations];
                      next[idx] = { ...next[idx], school: e.target.value };
                      setEducations(next);
                    }}
                    placeholder="Trường học"
                    className="col-span-6 px-2.5 py-1.5 rounded-lg utt-surface"
                  />
                  <input
                    value={ed.major}
                    onChange={(e) => {
                      const next = [...educations];
                      next[idx] = { ...next[idx], major: e.target.value };
                      setEducations(next);
                    }}
                    placeholder="Chuyên ngành"
                    className="col-span-4 px-2.5 py-1.5 rounded-lg utt-surface"
                  />
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    max={4}
                    value={ed.gpa ?? ''}
                    onChange={(e) => {
                      const next = [...educations];
                      next[idx] = {
                        ...next[idx],
                        gpa: e.target.value ? Number(e.target.value) : null,
                      };
                      setEducations(next);
                    }}
                    placeholder="GPA"
                    className="col-span-2 px-2.5 py-1.5 rounded-lg utt-surface"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={ed.from}
                      onChange={(e) => {
                        const next = [...educations];
                        next[idx] = { ...next[idx], from: e.target.value };
                        setEducations(next);
                      }}
                      className="px-2 py-1 rounded-lg utt-surface"
                    />
                    <span className="utt-subtle">→</span>
                    <input
                      type="date"
                      value={ed.to || ''}
                      onChange={(e) => {
                        const next = [...educations];
                        next[idx] = { ...next[idx], to: e.target.value || null };
                        setEducations(next);
                      }}
                      className="px-2 py-1 rounded-lg utt-surface"
                    />
                  </div>
                  {educations.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setEducations((prev) => prev.filter((_, i) => i !== idx))}
                      className="px-2.5 py-1 rounded-full badge-err font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Xóa
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Experience */}
          <div className="p-4 rounded-2xl utt-surface space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="font-semibold">💼 Kinh nghiệm / Dự án (<code>experiences[]</code>)</div>
              <button
                type="button"
                onClick={() =>
                  setExperiences((prev) => [
                    ...prev,
                    { ...EMPTY_EXP, company: '', position: '', description: '' },
                  ])
                }
                className="px-2.5 py-1 rounded-full badge-blue font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Thêm kinh nghiệm
              </button>
            </div>
            {experiences.map((ex, idx) => (
              <div key={idx} className="space-y-2 p-3 rounded-xl utt-card">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={ex.company}
                    onChange={(e) => {
                      const next = [...experiences];
                      next[idx] = { ...next[idx], company: e.target.value };
                      setExperiences(next);
                    }}
                    placeholder="Công ty / Dự án"
                    className="px-2.5 py-1.5 rounded-lg utt-surface"
                  />
                  <input
                    value={ex.position}
                    onChange={(e) => {
                      const next = [...experiences];
                      next[idx] = { ...next[idx], position: e.target.value };
                      setExperiences(next);
                    }}
                    placeholder="Vị trí"
                    className="px-2.5 py-1.5 rounded-lg utt-surface"
                  />
                </div>
                <textarea
                  rows={2}
                  value={ex.description}
                  onChange={(e) => {
                    const next = [...experiences];
                    next[idx] = { ...next[idx], description: e.target.value };
                    setExperiences(next);
                  }}
                  placeholder="Mô tả thành tích..."
                  className="w-full px-2.5 py-1.5 rounded-lg utt-surface"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={ex.from}
                      onChange={(e) => {
                        const next = [...experiences];
                        next[idx] = { ...next[idx], from: e.target.value };
                        setExperiences(next);
                      }}
                      className="px-2 py-1 rounded-lg utt-surface"
                    />
                    <span className="utt-subtle">→</span>
                    <input
                      type="date"
                      value={ex.to || ''}
                      onChange={(e) => {
                        const next = [...experiences];
                        next[idx] = { ...next[idx], to: e.target.value || null };
                        setExperiences(next);
                      }}
                      className="px-2 py-1 rounded-lg utt-surface"
                    />
                  </div>
                  {experiences.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setExperiences((prev) => prev.filter((_, i) => i !== idx))}
                      className="px-2.5 py-1 rounded-full badge-err font-semibold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Xóa
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-2 cursor-pointer font-medium">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="accent-[#14539A]"
            />
            <span>Đặt làm CV mặc định khi ứng tuyển</span>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-full btn-utt-blue font-bold cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Đang lưu...' : editingId ? 'Lưu cập nhật CV' : 'Tạo phiên bản CV'}</span>
          </button>
        </form>

        {/* Live CV Preview */}
        <div className="lg:col-span-6 lg:sticky lg:top-20 utt-card rounded-3xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3 border-b utt-divider pb-4">
            <div>
              <div
                className="text-xs font-bold uppercase tracking-wide"
                style={{ color: 'var(--s-orange-text)' }}
              >
                Xem trước bản CV (HR sẽ thấy)
              </div>
              <h2 className="text-xl font-bold mt-1">{user?.full_name || 'Ứng viên JobUTT'}</h2>
              <div className="text-xs utt-muted mt-0.5">{user?.email}</div>
            </div>
            <span className="badge-blue text-xs px-3 py-1 rounded-full font-semibold">
              {title || 'Tiêu đề CV'}
            </span>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="font-bold uppercase utt-subtle">Tóm tắt năng lực</div>
            <p className="utt-muted prose-reading">{summary || 'Chưa nhập mô tả...'}</p>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-bold uppercase utt-subtle">Kỹ năng</div>
            <div className="flex flex-wrap gap-1.5">
              {parsedSkills.map((s) => (
                <span key={s} className="badge-blue px-2.5 py-0.5 rounded-full font-medium">
                  {s}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-bold uppercase utt-subtle">Kinh nghiệm &amp; Dự án</div>
            {experiences.map((ex, i) => (
              <div key={i} className="p-3.5 rounded-xl utt-surface space-y-1">
                <div className="font-semibold">
                  {ex.position} — {ex.company}
                </div>
                <p className="utt-muted leading-relaxed">{ex.description}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-bold uppercase utt-subtle">Học vấn</div>
            {educations.map((ed, i) => (
              <div
                key={i}
                className="p-3.5 rounded-xl utt-surface flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-semibold">{ed.school}</div>
                  <div className="utt-muted">{ed.major}</div>
                </div>
                {ed.gpa !== null && (
                  <span className="badge-ok px-2.5 py-1 rounded-full font-semibold">
                    GPA {ed.gpa}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
