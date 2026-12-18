import type { ApplicationStatus, Job } from '../types/api';

export interface CategoryTaxonomy {
  id: string;
  name: string;
  icon: string;
  skills: string[];
  queryHint: string;
}

export const JOB_CATEGORIES: CategoryTaxonomy[] = [
  {
    id: 'backend',
    name: 'Backend & Cơ sở dữ liệu',
    icon: '⚙️',
    skills: ['Node.js', 'MongoDB', 'TypeScript', 'Express', 'PostgreSQL', 'Java', 'Go'],
    queryHint: 'Node.js',
  },
  {
    id: 'frontend',
    name: 'Frontend & UI/UX',
    icon: '🎨',
    skills: ['React', 'Tailwind CSS', 'TypeScript', 'Vue', 'Next.js', 'Figma'],
    queryHint: 'React',
  },
  {
    id: 'fullstack',
    name: 'Fullstack & Web App',
    icon: '⚡',
    skills: ['Node.js', 'React', 'MongoDB', 'Docker', 'TypeScript'],
    queryHint: 'Fullstack',
  },
  {
    id: 'data',
    name: 'Dữ liệu, BI & AI',
    icon: '📊',
    skills: ['Python', 'SQL', 'MongoDB', 'Analytics', 'Machine Learning', 'ETL'],
    queryHint: 'Python',
  },
  {
    id: 'qa',
    name: 'Kiểm thử QA & DevOps',
    icon: '🛡️',
    skills: ['Docker', 'Jest', 'CI/CD', 'Linux', 'Kubernetes', 'AWS'],
    queryHint: 'Docker',
  },
];

export const SALARY_BUCKETS = [
  { id: '0-15', label: 'Dưới 15 triệu', min: 0, max: 15_000_000 },
  { id: '15-30', label: '15 – 30 triệu', min: 15_000_000, max: 30_000_000 },
  { id: '30-50', label: '30 – 50 triệu', min: 30_000_000, max: 50_000_000 },
  { id: '50+', label: 'Trên 50 triệu', min: 50_000_000, max: undefined },
];

export const STATUS_BADGE_META: Record<
  ApplicationStatus,
  { label: string; badgeClass: string; step: number }
> = {
  APPLIED: { label: 'Đã nộp (APPLIED)', badgeClass: 'badge-blue', step: 0 },
  SCREENING: { label: 'Sàng lọc (SCREENING)', badgeClass: 'badge-purple', step: 1 },
  INTERVIEW: { label: 'Phỏng vấn (INTERVIEW)', badgeClass: 'badge-orange', step: 2 },
  OFFER: { label: 'Đề nghị (OFFER)', badgeClass: 'badge-blue', step: 3 },
  HIRED: { label: 'Trúng tuyển (HIRED)', badgeClass: 'badge-ok', step: 4 },
  REJECTED: { label: 'Từ chối (REJECTED)', badgeClass: 'badge-err', step: -1 },
  WITHDRAWN: { label: 'Đã rút (WITHDRAWN)', badgeClass: 'badge-gray', step: -1 },
};

export function formatSalaryVnd(min: number, max: number): string {
  const toTr = (n: number) => {
    const m = n / 1_000_000;
    return Number.isInteger(m) ? `${m}` : m.toFixed(1);
  };
  if (!min && !max) return 'Thỏa thuận';
  return `${toTr(min)} – ${toTr(max)} triệu`;
}

export function formatDateVn(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function getInitials(name?: string): string {
  if (!name) return 'JU';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function escXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const COVER_PALETTES: [string, string, 'code' | 'ui' | 'data' | 'qa' | 'cloud'][] = [
  ['#0B3A70', '#1D4ED8', 'code'],
  ['#14539A', '#EA580C', 'ui'],
  ['#0E4482', '#0D9488', 'data'],
  ['#1E3A8A', '#D97706', 'qa'],
  ['#0F3D7A', '#0284C7', 'cloud'],
  ['#0B3A70', '#F97316', 'code'],
];

export function generateJobCoverSvg(job: Job, ignoreLogoUrl = false): string {
  const logoUrl = job.company_snapshot?.logo_url || '';
  const isMockCdn = logoUrl.includes('cdn.jobutt.edu.vn');
  if (!ignoreLogoUrl && logoUrl.startsWith('http') && !isMockCdn) {
    return logoUrl;
  }
  let hash = 0;
  const seed = job._id || job.title;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const [c1, c2, iconType] = COVER_PALETTES[hash % COVER_PALETTES.length];
  const company = (job.company_snapshot?.name || 'JobUTT Partner').slice(0, 28);
  const sub = `${job.location?.city || 'Việt Nam'} · ${formatSalaryVnd(job.salary_range?.min || 0, job.salary_range?.max || 0)}`;
  const tag = (job.skills?.[0] || job.work_mode || 'CNTT').slice(0, 18);

  const icons = {
    code: `<rect x="208" y="24" width="64" height="44" rx="10" fill="#FFFFFF" opacity="0.18"/><path d="M228 41 L220 46 L228 51 M252 41 L260 46 L252 51 M243 37 L237 55" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" fill="none"/>`,
    ui: `<rect x="206" y="24" width="68" height="44" rx="10" fill="#FFFFFF" opacity="0.18"/><circle cx="222" cy="39" r="6" fill="#FDBA74"/><rect x="234" y="34" width="28" height="5" rx="2.5" fill="#FFFFFF" opacity="0.85"/><rect x="216" y="50" width="48" height="8" rx="4" fill="#FFFFFF" opacity="0.45"/>`,
    data: `<rect x="208" y="24" width="64" height="44" rx="10" fill="#FFFFFF" opacity="0.18"/><rect x="220" y="48" width="8" height="12" rx="2" fill="#FDBA74"/><rect x="236" y="40" width="8" height="20" rx="2" fill="#FFFFFF"/><rect x="252" y="32" width="8" height="28" rx="2" fill="#93C5FD"/>`,
    qa: `<circle cx="240" cy="46" r="22" fill="#FFFFFF" opacity="0.18"/><path d="M231 46 L238 53 L251 39" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    cloud: `<rect x="206" y="24" width="68" height="44" rx="10" fill="#FFFFFF" opacity="0.18"/><circle cx="232" cy="48" r="10" fill="#FFFFFF" opacity="0.85"/><circle cx="248" cy="46" r="12" fill="#FFFFFF" opacity="0.95"/><rect x="224" y="50" width="32" height="8" rx="4" fill="#FFFFFF"/>`,
  };

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 200" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${escXml(c1)}"/>
        <stop offset="100%" stop-color="${escXml(c2)}"/>
      </linearGradient>
    </defs>
    <rect width="480" height="200" fill="url(#bg)"/>
    <circle cx="420" cy="28" r="76" fill="#FFFFFF" opacity="0.09"/>
    <circle cx="64" cy="180" r="70" fill="#FFF7ED" opacity="0.10"/>
    ${icons[iconType]}
    <text x="240" y="104" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="700">${escXml(company)}</text>
    <text x="240" y="130" text-anchor="middle" fill="#FFEDD5" font-family="Segoe UI, Arial, sans-serif" font-size="13">${escXml(sub)}</text>
    <rect x="170" y="148" width="140" height="24" rx="12" fill="#000000" opacity="0.22"/>
    <text x="240" y="164" text-anchor="middle" fill="#FFFFFF" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="600">${escXml(tag)}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
