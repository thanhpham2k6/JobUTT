import { Bookmark, CheckCircle2, MapPin } from 'lucide-react';
import type { Job } from '../types/api';
import { formatDateVn, formatSalaryVnd, generateJobCoverSvg } from '../utils/visuals';

interface JobCardProps {
  job: Job;
  saved?: boolean;
  onSelect: (job: Job) => void;
  onToggleSave?: (job: Job) => void;
  compact?: boolean;
  active?: boolean;
}

export function JobCard({
  job,
  saved = false,
  onSelect,
  onToggleSave,
  compact = false,
  active = false,
}: JobCardProps) {
  const coverSrc = generateJobCoverSvg(job);

  if (compact) {
    return (
      <div
        onClick={() => onSelect(job)}
        className="p-4 cursor-pointer transition hover:opacity-95 space-y-2.5"
        style={
          active
            ? {
                background: 'var(--s-blue-soft)',
                boxShadow: 'inset 3px 0 0 var(--s-blue)',
              }
            : undefined
        }
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0">
            <img
              src={coverSrc}
              alt={job.company_snapshot?.name || job.title}
              onError={(e) => {
                e.currentTarget.src = generateJobCoverSvg(job, true);
              }}
              className="w-12 h-12 rounded-xl object-cover shrink-0 border"
              style={{ borderColor: 'var(--s-border)' }}
            />
            <div className="min-w-0">
              <h3 className="font-semibold text-[15px] leading-snug line-clamp-2">{job.title}</h3>
              <div className="text-xs utt-muted mt-0.5 flex items-center gap-1 truncate">
                <span className="truncate">{job.company_snapshot?.name || 'Doanh nghiệp'}</span>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--s-ok-text)' }} />
              </div>
            </div>
          </div>
          {onToggleSave && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleSave(job);
              }}
              className={`p-1.5 rounded-lg cursor-pointer shrink-0 ${
                saved ? 'badge-orange' : 'utt-subtle hover:opacity-80'
              }`}
              title={saved ? 'Bỏ lưu tin' : 'Lưu tin'}
            >
              <Bookmark className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold" style={{ color: 'var(--s-orange-text)' }}>
            {formatSalaryVnd(job.salary_range.min, job.salary_range.max)}
          </span>
          <span className="utt-subtle flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            {job.location.city}
          </span>
          <span className="badge-blue px-2 py-0.2 rounded-full font-medium">{job.work_mode}</span>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-1">
            {job.skills.slice(0, 3).map((sk) => (
              <span key={sk} className="px-2 py-0.5 rounded-md utt-surface">
                {sk}
              </span>
            ))}
            {job.skills.length > 3 && (
              <span className="utt-subtle px-1">+{job.skills.length - 3}</span>
            )}
          </div>
          <span className="utt-subtle shrink-0">Hạn {formatDateVn(job.deadline)}</span>
        </div>
      </div>
    );
  }

  return (
    <article
      onClick={() => onSelect(job)}
      className="utt-card utt-card-hover rounded-2xl overflow-hidden cursor-pointer flex flex-col"
    >
      <div className="relative aspect-[12/5] w-full overflow-hidden">
        <img
          src={coverSrc}
          alt={job.title}
          onError={(e) => {
            e.currentTarget.src = generateJobCoverSvg(job, true);
          }}
          className="w-full h-full object-cover block"
        />
        <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/55 text-white text-xs font-medium">
          {job.work_mode}
        </span>
        {onToggleSave && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(job);
            }}
            className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 text-[#EA580C] flex items-center justify-center cursor-pointer shadow-sm"
            title={saved ? 'Bỏ lưu' : 'Lưu tin'}
          >
            <Bookmark className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div className="space-y-1">
          <h3 className="font-semibold text-[15px] leading-snug line-clamp-2">{job.title}</h3>
          <div className="text-xs utt-muted flex items-center gap-1">
            <span className="truncate">{job.company_snapshot?.name}</span>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--s-ok-text)' }} />
          </div>
        </div>

        <div className="flex flex-wrap gap-1 text-xs">
          {job.skills.slice(0, 3).map((sk) => (
            <span key={sk} className="px-2 py-0.5 rounded-md utt-surface">
              {sk}
            </span>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2.5 border-t utt-divider text-xs">
          <span className="font-bold" style={{ color: 'var(--s-orange-text)' }}>
            {formatSalaryVnd(job.salary_range.min, job.salary_range.max)}
          </span>
          <span className="utt-subtle flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            {job.location.city}
          </span>
        </div>
      </div>
    </article>
  );
}
