import bcrypt from 'bcryptjs';
import { faker } from '@faker-js/faker';
import mongoose, { Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db';
import { ApplicationStatus } from '../models/application.model';
import { CompanyVerifiedStatus } from '../models/company.model';
import { InterviewMode, InterviewResult, InterviewStatus } from '../models/interview.model';
import { buildJobSearchNormalized, JobStatus, JobWorkMode } from '../models/job.model';
import { buildResumeSearchNormalized } from '../models/resume.model';
import { normalizeSkills } from '../utils/normalize';

const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL || 'admin@jobutt.edu.vn').toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@123456';
const ADMIN_FULL_NAME = process.env.SEED_ADMIN_NAME || 'Quản Trị Viên JobUTT';

const BASE_COUNTS = {
  companies: 1_000,
  hrUsers: 2_000,
  candidateUsers: 23_000,
  resumes: 30_000,
  jobs: 40_000,
  applications: 60_000,
  savedJobs: 25_000,
  interviews: 10_000,
};

const CITIES_WEIGHTED = [
  'Hà Nội',
  'Hà Nội',
  'Hà Nội',
  'Hà Nội',
  'Hà Nội',
  'Hà Nội',
  'Hà Nội',
  'TP. Hồ Chí Minh',
  'TP. Hồ Chí Minh',
  'TP. Hồ Chí Minh',
  'TP. Hồ Chí Minh',
  'TP. Hồ Chí Minh',
  'TP. Hồ Chí Minh',
  'TP. Hồ Chí Minh',
  'Đà Nẵng',
  'Đà Nẵng',
  'Đà Nẵng',
  'Hải Phòng',
  'Cần Thơ',
  'Bắc Ninh',
  'Bình Dương',
];

const COMPANY_PREFIXES = [
  'Công ty TNHH Giải pháp Công nghệ',
  'Công ty Cổ phần Phần mềm',
  'Tập đoàn Công nghệ số',
  'Công ty TNHH Hệ thống Thông tin',
  'Công ty Cổ phần Thương mại Điện tử',
  'Công ty TNHH Tài chính Công nghệ',
  'Công ty Cổ phần Viễn thông',
  'Công ty TNHH Dữ liệu & AI',
];

const COMPANY_CORES = [
  'Việt Nam',
  'FPT Software',
  'Sông Hồng',
  'Thăng Long',
  'Đông Đô',
  'Tiên Phong',
  'Bách Khoa',
  'Giao Thông Số',
  'An Phát',
  'Minh Trí',
  'Sao Khuê',
  'Hòa Bình',
  'Trí Tuệ Việt',
  'FinTech Việt',
  'CloudNext',
  'DataCore',
  'SmartLogistics',
  'NovaTech',
  'VietSky',
  'TechHub',
];

const COMPANY_SIZES = ['10-50', '50-100', '100-500', '500-1000', '1000+'];

const VN_SURNAMES = [
  'Nguyễn',
  'Trần',
  'Lê',
  'Phạm',
  'Hoàng',
  'Huỳnh',
  'Phan',
  'Vũ',
  'Võ',
  'Đặng',
  'Bùi',
  'Đỗ',
  'Hồ',
  'Ngô',
  'Dương',
  'Lý',
];

const VN_MIDDLES = [
  'Văn',
  'Thị',
  'Minh',
  'Quốc',
  'Hữu',
  'Quang',
  'Đức',
  'Thanh',
  'Ngọc',
  'Tuấn',
  'Hoài',
  'Gia',
  'Anh',
  'Thu',
  'Phương',
];

const VN_GIVEN_NAMES = [
  'An',
  'Anh',
  'Bình',
  'Chi',
  'Cường',
  'Dũng',
  'Doanh',
  'Đạt',
  'Giang',
  'Hà',
  'Hải',
  'Hiếu',
  'Hòa',
  'Huy',
  'Hương',
  'Khánh',
  'Khoa',
  'Linh',
  'Long',
  'Lương',
  'Mai',
  'Nam',
  'Ngân',
  'Nghĩa',
  'Nhung',
  'Phúc',
  'Phương',
  'Quân',
  'Sơn',
  'Tâm',
  'Thắng',
  'Thanh',
  'Thảo',
  'Thịnh',
  'Trang',
  'Trọng',
  'Trung',
  'Tú',
  'Tuấn',
  'Tùng',
  'Vân',
  'Việt',
];

const SKILLS_POOL = [
  'Node.js',
  'TypeScript',
  'MongoDB',
  'React',
  'Docker',
  'Express',
  'PostgreSQL',
  'Redis',
  'AWS',
  'Kubernetes',
  'Java',
  'Spring Boot',
  'Python',
  'SQL',
  'GraphQL',
  'Next.js',
  'Tailwind CSS',
  'Git',
  'CI/CD',
  'Microservices',
  'Kafka',
  'Vue.js',
  'Angular',
  'Flutter',
  'Go',
  'C#',
  '.NET',
  'Linux',
  'Elasticsearch',
  'Jest',
];

const JOB_TEMPLATES = [
  {
    title: 'Lập trình viên Backend Node.js',
    desc: 'Phát triển hệ thống REST API hiệu năng cao với Node.js, TypeScript và MongoDB Replica Set.',
    coreSkills: ['Node.js', 'TypeScript', 'MongoDB', 'Express'],
  },
  {
    title: 'Kỹ sư Phần mềm Fullstack TypeScript',
    desc: 'Xây dựng ứng dụng web toàn diện với React, Next.js, Node.js và tối ưu truy vấn cơ sở dữ liệu.',
    coreSkills: ['TypeScript', 'React', 'Node.js', 'MongoDB'],
  },
  {
    title: 'Chuyên viên Quản trị Cơ sở dữ liệu MongoDB',
    desc: 'Thiết kế lược đồ NoSQL, tối ưu hóa Index, Aggregation Pipeline và quản trị cụm Replica Set.',
    coreSkills: ['MongoDB', 'Linux', 'Docker', 'SQL'],
  },
  {
    title: 'Lập trình viên Frontend React & Tailwind',
    desc: 'Thiết kế giao diện hiện đại, tối ưu trải nghiệm người dùng cho nền tảng tuyển dụng trực tuyến.',
    coreSkills: ['React', 'TypeScript', 'Tailwind CSS', 'Next.js'],
  },
  {
    title: 'Kỹ sư DevOps & Hạ tầng Đám mây',
    desc: 'Triển khai CI/CD, quản lý container Docker, Kubernetes và giám sát hạ tầng AWS.',
    coreSkills: ['Docker', 'Kubernetes', 'AWS', 'CI/CD'],
  },
  {
    title: 'Lập trình viên Backend Java Spring Boot',
    desc: 'Phát triển kiến trúc Microservices chịu tải cao cho hệ thống ngân hàng số và thương mại điện tử.',
    coreSkills: ['Java', 'Spring Boot', 'PostgreSQL', 'Microservices'],
  },
  {
    title: 'Kỹ sư Dữ liệu (Data Engineer)',
    desc: 'Xây dựng đường ống dữ liệu ETL thời gian thực bằng Python, Kafka và kho dữ liệu phân tán.',
    coreSkills: ['Python', 'SQL', 'Kafka', 'AWS'],
  },
  {
    title: 'Chuyên viên Kiểm thử Phần mềm (QA/QC Automation)',
    desc: 'Viết kịch bản kiểm thử tự động API và giao diện với Jest, đảm bảo chất lượng phát hành.',
    coreSkills: ['Jest', 'TypeScript', 'Git', 'CI/CD'],
  },
  {
    title: 'Lập trình viên Mobile Flutter',
    desc: 'Phát triển ứng dụng di động đa nền tảng Android & iOS tối ưu hiệu năng và đồng bộ API.',
    coreSkills: ['Flutter', 'Git', 'GraphQL', 'CI/CD'],
  },
  {
    title: 'Kỹ sư Backend Golang Microservices',
    desc: 'Thiết kế dịch vụ phân tán độ trễ thấp bằng Go, Redis, Kafka và Elasticsearch.',
    coreSkills: ['Go', 'Redis', 'Kafka', 'Elasticsearch'],
  },
  {
    title: 'Lập trình viên .NET Core & SQL Server',
    desc: 'Xây dựng hệ thống ERP doanh nghiệp, tối ưu hóa truy vấn và bảo mật phân quyền RBAC.',
    coreSkills: ['C#', '.NET', 'SQL', 'Docker'],
  },
  {
    title: 'Kỹ sư Phân tích & Tìm kiếm Elasticsearch',
    desc: 'Tối ưu công cụ tìm kiếm toàn văn, phân tích nhật ký tập trung và xây dựng báo cáo BI.',
    coreSkills: ['Python', 'MongoDB', 'Elasticsearch', 'SQL'],
  },
  {
    title: 'Kỹ sư Trí tuệ Nhân tạo (AI/ML)',
    desc: 'Huấn luyện mô hình học máy, xử lý ngôn ngữ tự nhiên tiếng Việt và triển khai suy luận tốc độ cao.',
    coreSkills: ['Python', 'Docker', 'AWS', 'SQL'],
  },
  {
    title: 'Chuyên viên An toàn Thông tin (Cybersecurity)',
    desc: 'Đánh giá lỗ hổng bảo mật ứng dụng web, giám sát SOC và thiết lập chính sách tường lửa.',
    coreSkills: ['Linux', 'Docker', 'AWS', 'Git'],
  },
  {
    title: 'Lập trình viên Frontend Vue.js & Nuxt',
    desc: 'Phát triển cổng thông tin khách hàng, tối ưu SEO và tốc độ tải trang trên thiết bị di động.',
    coreSkills: ['Vue.js', 'TypeScript', 'Tailwind CSS', 'Git'],
  },
  {
    title: 'Lập trình viên Frontend Angular Doanh nghiệp',
    desc: 'Xây dựng hệ thống quản trị nội bộ quy mô lớn cho lĩnh vực tài chính và vận tải.',
    coreSkills: ['Angular', 'TypeScript', 'GraphQL', 'Jest'],
  },
  {
    title: 'Kỹ sư Hệ thống Nhúng & IoT Giao thông',
    desc: 'Phát triển firmware thiết bị giám sát hành trình, cảm biến thông minh và truyền tin thời gian thực.',
    coreSkills: ['Linux', 'Python', 'Kafka', 'Git'],
  },
  {
    title: 'Chuyên viên Quản trị Chuỗi cung ứng & Logistics',
    desc: 'Vận hành phần mềm điều phối vận tải, tối ưu tuyến đường giao nhận và quản lý kho bãi.',
    coreSkills: ['SQL', 'Python', 'Git', 'CI/CD'],
  },
  {
    title: 'Kỹ sư Blockchain & Hợp đồng Thông minh',
    desc: 'Xây dựng ứng dụng Web3, kiểm toán smart contract và tích hợp ví điện tử bảo mật cao.',
    coreSkills: ['TypeScript', 'Node.js', 'Go', 'Docker'],
  },
  {
    title: 'Chuyên viên Phân tích Nghiệp vụ (Business Analyst)',
    desc: 'Khảo sát quy trình doanh nghiệp, viết đặc tả SRS, thiết kế luồng nghiệp vụ và kiểm thử UAT.',
    coreSkills: ['SQL', 'Git', 'GraphQL', 'MongoDB'],
  },
  {
    title: 'Kỹ sư Thiết kế Giao diện UI/UX Sản phẩm số',
    desc: 'Nghiên cứu hành vi người dùng, dựng wireframe, design system và phối hợp phát triển Frontend.',
    coreSkills: ['React', 'Tailwind CSS', 'Vue.js', 'Git'],
  },
  {
    title: 'Kỹ sư Hạ tầng Mạng & Điện toán Đám mây',
    desc: 'Thiết kế kiến trúc mạng sẵn sàng cao, cân bằng tải và tự động hóa triển khai trên đám mây.',
    coreSkills: ['AWS', 'Linux', 'Kubernetes', 'Docker'],
  },
  {
    title: 'Chuyên viên Quản trị Dự án Công nghệ (IT PM)',
    desc: 'Lập kế hoạch Agile/Scrum, điều phối nguồn lực kỹ thuật và đảm bảo tiến độ bàn giao dự án.',
    coreSkills: ['Git', 'CI/CD', 'SQL', 'Microservices'],
  },
  {
    title: 'Lập trình viên Tích hợp Hệ thống ERP & SAP',
    desc: 'Tùy biến phân hệ kế toán, nhân sự và đồng bộ dữ liệu liên thông giữa ERP với nền tảng web.',
    coreSkills: ['Java', 'SQL', 'PostgreSQL', 'Spring Boot'],
  },
  {
    title: 'Kỹ sư Quản trị Dữ liệu PostgreSQL & Redis',
    desc: 'Tối ưu chiến lược caching, phân vùng bảng lớn và thiết lập sao lưu phục hồi tự động.',
    coreSkills: ['PostgreSQL', 'Redis', 'Linux', 'Docker'],
  },
];

const SENIORITY_LEVELS = ['Fresher', 'Junior', 'Middle', 'Senior', 'Lead'];

const SCHOOLS = [
  'Trường Đại học Công nghệ Giao thông Vận tải (UTT)',
  'Đại học Bách khoa Hà Nội',
  'Trường Đại học Công nghệ - ĐHQGHN',
  'Học viện Công nghệ Bưu chính Viễn thông',
  'Trường Đại học Khoa học Tự nhiên TP.HCM',
  'Trường Đại học Công nghệ Thông tin TP.HCM',
  'Trường Đại học Bách khoa Đà Nẵng',
  'Trường Đại học Kinh tế Quốc dân',
];

const MAJORS = [
  'Hệ thống Thông tin',
  'Công nghệ Thông tin',
  'Kỹ thuật Phần mềm',
  'Khoa học Máy tính',
  'An toàn Thông tin',
  'Khoa học Dữ liệu',
];

const TIME_SLOTS = [
  '08:30-09:30',
  '09:30-10:30',
  '10:30-11:30',
  '13:30-14:30',
  '14:30-15:30',
  '15:30-16:30',
  '16:30-17:30',
  '18:00-19:00',
];

const APP_STATUS_LIST: ApplicationStatus[] = [
  'APPLIED',
  'SCREENING',
  'INTERVIEW',
  'OFFER',
  'HIRED',
  'REJECTED',
  'WITHDRAWN',
];

function parseCliOptions() {
  const args = process.argv.slice(2);
  let clearOnly = false;
  let scale = 1;
  let batchSize = 3_000;

  for (const arg of args) {
    if (arg === '--clear') {
      clearOnly = true;
    } else if (arg.startsWith('--scale=')) {
      const parsed = Number(arg.split('=')[1]);
      if (Number.isFinite(parsed) && parsed > 0) {
        scale = parsed;
      }
    } else if (arg.startsWith('--batch=')) {
      const parsed = Number(arg.split('=')[1]);
      if (Number.isFinite(parsed) && parsed >= 500 && parsed <= 10_000) {
        batchSize = Math.floor(parsed);
      }
    }
  }

  return { clearOnly, scale, batchSize };
}

function randomVnName(): string {
  const s = VN_SURNAMES[Math.floor(Math.random() * VN_SURNAMES.length)];
  const m = VN_MIDDLES[Math.floor(Math.random() * VN_MIDDLES.length)];
  const g = VN_GIVEN_NAMES[Math.floor(Math.random() * VN_GIVEN_NAMES.length)];
  return `${s} ${m} ${g}`;
}

function pickRandomSkills(base: string[], extraCount: number): string[] {
  const result = [...base];
  for (let i = 0; i < extraCount; i += 1) {
    result.push(SKILLS_POOL[Math.floor(Math.random() * SKILLS_POOL.length)]);
  }
  return normalizeSkills(result);
}

function pickApplicationStatusCode(): number {
  // 0: APPLIED (30%), 1: SCREENING (20%), 2: INTERVIEW (20%),
  // 3: OFFER (8%), 4: HIRED (7%), 5: REJECTED (12%), 6: WITHDRAWN (3%)
  const r = Math.random();
  if (r < 0.30) return 0;
  if (r < 0.50) return 1;
  if (r < 0.70) return 2;
  if (r < 0.78) return 3;
  if (r < 0.85) return 4;
  if (r < 0.97) return 5;
  return 6;
}

function pickSalaryRange(): { min: number; max: number; currency: string } {
  const r = Math.random();
  if (r < 0.22) {
    // < 15 triệu
    const min = (6 + Math.floor(Math.random() * 5)) * 1_000_000;
    const max = min + (2 + Math.floor(Math.random() * 4)) * 1_000_000;
    return { min, max: Math.min(max, 14_500_000), currency: 'VND' };
  }
  if (r < 0.62) {
    // 15 - 30 triệu
    const min = (12 + Math.floor(Math.random() * 9)) * 1_000_000;
    const max = Math.max(min + 3_000_000, (16 + Math.floor(Math.random() * 14)) * 1_000_000);
    return { min, max: Math.min(max, 29_500_000), currency: 'VND' };
  }
  if (r < 0.88) {
    // 30 - 50 triệu
    const min = (22 + Math.floor(Math.random() * 13)) * 1_000_000;
    const max = Math.max(min + 5_000_000, (31 + Math.floor(Math.random() * 19)) * 1_000_000);
    return { min, max: Math.min(max, 49_500_000), currency: 'VND' };
  }
  // >= 50 triệu
  const min = (40 + Math.floor(Math.random() * 25)) * 1_000_000;
  const max = min + (12 + Math.floor(Math.random() * 30)) * 1_000_000;
  return { min, max, currency: 'VND' };
}

async function insertInBatches(
  collectionName: string,
  docs: Record<string, unknown>[],
  batchSize: number
): Promise<number> {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database connection is not initialized');
  const col = db.collection(collectionName);
  let inserted = 0;

  for (let offset = 0; offset < docs.length; offset += batchSize) {
    const chunk = docs.slice(offset, offset + batchSize);
    const res = await col.insertMany(chunk, { ordered: false });
    inserted += res.insertedCount;
  }

  return inserted;
}

async function clearSeededData(): Promise<void> {
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database connection is not initialized');

  const collectionsToClear = [
    'saved_jobs',
    'interviews',
    'applications',
    'resumes',
    'jobs',
    'companies',
  ];

  for (const name of collectionsToClear) {
    await db.collection(name).deleteMany({});
  }

  // Giữ nguyên tài khoản ADMIN mặc định (admin@jobutt.edu.vn)
  await db.collection('users').deleteMany({ email: { $ne: ADMIN_EMAIL } });

  // Đảm bảo luôn có tài khoản ADMIN sẵn sàng
  const existingAdmin = await db.collection('users').findOne({ email: ADMIN_EMAIL });
  if (!existingAdmin) {
    const adminHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    const now = new Date();
    await db.collection('users').insertOne({
      email: ADMIN_EMAIL,
      password_hash: adminHash,
      full_name: ADMIN_FULL_NAME,
      role: 'ADMIN',
      status: 'ACTIVE',
      company_id: null,
      created_at: now,
      updated_at: now,
    });
  }
}

async function run(): Promise<void> {
  const { clearOnly, scale, batchSize } = parseCliOptions();
  faker.seed(20261209);

  await connectDatabase();
  const db = mongoose.connection.db;
  if (!db) throw new Error('Database connection is not ready');

  if (clearOnly) {
    const t0 = performance.now();
    await clearSeededData();
    const elapsed = ((performance.now() - t0) / 1000).toFixed(2);
    console.log(`[seed:clear] Cleared seeded collections in ${elapsed}s (preserved ${ADMIN_EMAIL}).`);
    return;
  }

  const counts = {
    companies: Math.max(10, Math.round(BASE_COUNTS.companies * scale)),
    hrUsers: Math.max(20, Math.round(BASE_COUNTS.hrUsers * scale)),
    candidateUsers: Math.max(50, Math.round(BASE_COUNTS.candidateUsers * scale)),
    resumes: Math.max(60, Math.round(BASE_COUNTS.resumes * scale)),
    jobs: Math.max(80, Math.round(BASE_COUNTS.jobs * scale)),
    applications: Math.max(100, Math.round(BASE_COUNTS.applications * scale)),
    savedJobs: Math.max(50, Math.round(BASE_COUNTS.savedJobs * scale)),
    interviews: Math.max(20, Math.round(BASE_COUNTS.interviews * scale)),
  };

  console.log(
    `[seed:scale] Starting JobUTT scale seeding (scale=${scale}, batchSize=${batchSize})...`
  );
  const totalStart = performance.now();

  // Dọn dữ liệu cũ (giữ nguyên ADMIN) để chạy seed:scale idempotent
  await clearSeededData();

  const nowMs = Date.now();
  const DAY_MS = 86_400_000;
  const sharedPasswordHash = await bcrypt.hash('SeedPass@123', 8);

  // =========================================================
  // 1. COMPANIES (~1,000)
  // =========================================================
  const tComp = performance.now();
  interface CompanyMeta {
    _id: Types.ObjectId;
    name: string;
    logo_url: string;
    city: string;
    address: string;
    verified_status: CompanyVerifiedStatus;
    hrIds: Types.ObjectId[];
  }

  const companyMetas: CompanyMeta[] = [];
  const verifiedCompanyIndices: number[] = [];
  const companyDocs: Record<string, unknown>[] = [];

  for (let i = 0; i < counts.companies; i += 1) {
    const _id = new Types.ObjectId();
    const prefix = COMPANY_PREFIXES[i % COMPANY_PREFIXES.length];
    const core = COMPANY_CORES[Math.floor(i / COMPANY_PREFIXES.length) % COMPANY_CORES.length];
    const name = `${prefix} ${core} #${i + 1}`;
    const city = CITIES_WEIGHTED[i % CITIES_WEIGHTED.length];
    const address = `Số ${(i % 250) + 1} Đường ${faker.location.street()}, ${city}`;
    const logo_url = `https://cdn.jobutt.edu.vn/logos/company-${i + 1}.png`;
    const r = i / counts.companies;
    const verified_status: CompanyVerifiedStatus =
      r < 0.85 ? 'VERIFIED' : r < 0.95 ? 'PENDING' : 'REJECTED';
    const createdAt = new Date(nowMs - (180 + Math.floor(Math.random() * 180)) * DAY_MS);

    companyMetas.push({
      _id,
      name,
      logo_url,
      city,
      address,
      verified_status,
      hrIds: [],
    });
    if (verified_status === 'VERIFIED') {
      verifiedCompanyIndices.push(i);
    }

    companyDocs.push({
      _id,
      tax_code: String(1_000_000_000 + i),
      name,
      logo_url,
      size: COMPANY_SIZES[i % COMPANY_SIZES.length],
      address,
      city,
      description: `Doanh nghiệp hoạt động trong lĩnh vực công nghệ thông tin, chuyển đổi số và phát triển phần mềm tại ${city}.`,
      verified_status,
      created_at: createdAt,
      updated_at: createdAt,
    });
  }

  const insertedCompanies = await insertInBatches('companies', companyDocs, batchSize);
  companyDocs.length = 0;
  console.log(
    `  [1/7] companies:    ${insertedCompanies.toLocaleString()} docs (${((performance.now() - tComp) / 1000).toFixed(2)}s)`
  );

  // =========================================================
  // 2. USERS (~25,000 = 2,000 HR + 23,000 CANDIDATE)
  // =========================================================
  const tUsers = performance.now();
  const candidateIds: Types.ObjectId[] = new Array(counts.candidateUsers);
  let insertedUsers = 0;
  let userBatch: Record<string, unknown>[] = [];

  for (let i = 0; i < counts.hrUsers; i += 1) {
    const _id = new Types.ObjectId();
    // Bảo đảm mọi công ty đều có ít nhất 1 HR, phần dư ưu tiên công ty VERIFIED
    const compIdx =
      i < counts.companies
        ? i
        : verifiedCompanyIndices[i % verifiedCompanyIndices.length];
    const company = companyMetas[compIdx];
    company.hrIds.push(_id);

    const createdAt = new Date(nowMs - Math.floor(Math.random() * 180) * DAY_MS);
    userBatch.push({
      _id,
      email: `hr${i + 1}@jobutt-seed.vn`,
      password_hash: sharedPasswordHash,
      full_name: randomVnName(),
      role: 'HR',
      status: i % 50 === 0 ? 'LOCKED' : 'ACTIVE',
      company_id: company._id,
      created_at: createdAt,
      updated_at: createdAt,
    });

    if (userBatch.length >= batchSize) {
      const res = await db.collection('users').insertMany(userBatch, { ordered: false });
      insertedUsers += res.insertedCount;
      userBatch = [];
    }
  }

  for (let i = 0; i < counts.candidateUsers; i += 1) {
    const _id = new Types.ObjectId();
    candidateIds[i] = _id;
    const createdAt = new Date(nowMs - Math.floor(Math.random() * 180) * DAY_MS);
    userBatch.push({
      _id,
      email: `candidate${i + 1}@jobutt-seed.vn`,
      password_hash: sharedPasswordHash,
      full_name: randomVnName(),
      role: 'CANDIDATE',
      status: i % 50 === 0 ? 'LOCKED' : 'ACTIVE',
      company_id: null,
      created_at: createdAt,
      updated_at: createdAt,
    });

    if (userBatch.length >= batchSize) {
      const res = await db.collection('users').insertMany(userBatch, { ordered: false });
      insertedUsers += res.insertedCount;
      userBatch = [];
    }
  }
  if (userBatch.length > 0) {
    const res = await db.collection('users').insertMany(userBatch, { ordered: false });
    insertedUsers += res.insertedCount;
    userBatch = [];
  }
  console.log(
    `  [2/7] users:        ${insertedUsers.toLocaleString()} seeded (+1 ADMIN) (${((performance.now() - tUsers) / 1000).toFixed(2)}s)`
  );

  // =========================================================
  // 3. RESUMES (~30,000)
  // =========================================================
  const tResumes = performance.now();
  const defaultResumeIds: Types.ObjectId[] = new Array(counts.candidateUsers);
  let insertedResumes = 0;
  let resumeBatch: Record<string, unknown>[] = [];

  for (let i = 0; i < counts.resumes; i += 1) {
    const isDefault = i < counts.candidateUsers;
    const candIdx = isDefault ? i : i % counts.candidateUsers;
    const _id = new Types.ObjectId();
    if (isDefault) {
      defaultResumeIds[candIdx] = _id;
    }

    const tmpl = JOB_TEMPLATES[i % JOB_TEMPLATES.length];
    const level = SENIORITY_LEVELS[i % SENIORITY_LEVELS.length];
    const title = `CV ${level} ${tmpl.title}${isDefault ? '' : ' (Phiên bản nâng cao)'}`;
    const summary = `Ứng viên có kinh nghiệm thực chiến về ${tmpl.coreSkills.join(', ')}, tư duy hệ thống và làm việc nhóm tốt.`;
    const skills = pickRandomSkills(tmpl.coreSkills, 2);
    const school = SCHOOLS[i % SCHOOLS.length];
    const major = MAJORS[i % MAJORS.length];
    const experiences = [
      {
        company: companyMetas[i % companyMetas.length].name,
        position: `${level} ${tmpl.title}`,
        from: new Date('2023-06-01T00:00:00.000Z'),
        to: i % 3 === 0 ? null : new Date('2025-11-01T00:00:00.000Z'),
        description: `Tham gia xây dựng và tối ưu hệ thống sử dụng ${skills.slice(0, 3).join(', ')}.`,
      },
    ];
    const educations = [
      {
        school,
        major,
        from: new Date('2020-09-01T00:00:00.000Z'),
        to: new Date('2024-06-30T00:00:00.000Z'),
        gpa: Number((2.6 + (i % 14) * 0.1).toFixed(2)),
      },
    ];
    const search_normalized = buildResumeSearchNormalized({
      title,
      summary,
      skills,
      experiences,
      educations,
    });
    const createdAt = new Date(nowMs - Math.floor(Math.random() * 160) * DAY_MS);

    resumeBatch.push({
      _id,
      candidate_id: candidateIds[candIdx],
      title,
      summary,
      search_normalized,
      skills,
      experiences,
      educations,
      is_default: isDefault,
      created_at: createdAt,
      updated_at: createdAt,
    });

    if (resumeBatch.length >= batchSize) {
      const res = await db.collection('resumes').insertMany(resumeBatch, { ordered: false });
      insertedResumes += res.insertedCount;
      resumeBatch = [];
    }
  }
  if (resumeBatch.length > 0) {
    const res = await db.collection('resumes').insertMany(resumeBatch, { ordered: false });
    insertedResumes += res.insertedCount;
    resumeBatch = [];
  }
  console.log(
    `  [3/7] resumes:      ${insertedResumes.toLocaleString()} docs (${((performance.now() - tResumes) / 1000).toFixed(2)}s)`
  );

  // =========================================================
  // 4. PRE-PLAN JOBS & APPLICATIONS (đảm bảo đồng bộ applied_count & hired_count)
  // =========================================================
  const tJobs = performance.now();
  const jobIds: Types.ObjectId[] = new Array(counts.jobs);
  const jobCompanyIdx = new Int32Array(counts.jobs);
  const jobHrIds: Types.ObjectId[] = new Array(counts.jobs);
  const jobStatusCodes = new Uint8Array(counts.jobs); // 0: OPEN, 1: CLOSED, 2: EXPIRED, 3: DRAFT
  const jobCreatedMs = new Float64Array(counts.jobs);
  const nonDraftJobIndices: number[] = [];

  for (let j = 0; j < counts.jobs; j += 1) {
    jobIds[j] = new Types.ObjectId();
    const compIdx = verifiedCompanyIndices[j % verifiedCompanyIndices.length];
    jobCompanyIdx[j] = compIdx;
    const comp = companyMetas[compIdx];
    jobHrIds[j] = comp.hrIds[j % comp.hrIds.length];

    const r = Math.random();
    const statusCode = r < 0.70 ? 0 : r < 0.85 ? 1 : r < 0.95 ? 2 : 3;
    jobStatusCodes[j] = statusCode;
    if (statusCode !== 3) {
      nonDraftJobIndices.push(j);
    }
    jobCreatedMs[j] = nowMs - Math.floor(Math.random() * 150 * DAY_MS);
  }

  // Pre-plan 60,000 unique (candidateIdx, jobIdx) applications
  const maxUniquePairs = counts.candidateUsers * nonDraftJobIndices.length;
  const targetApps = Math.min(counts.applications, maxUniquePairs);
  const appCandIdx = new Int32Array(targetApps);
  const appJobIdx = new Int32Array(targetApps);
  const appStatusCode = new Uint8Array(targetApps);
  const appliedCountByJob = new Int32Array(counts.jobs);
  const hiredCountByJob = new Int32Array(counts.jobs);
  const seenAppPairs = new Set<number>();

  let plannedApps = 0;
  while (plannedApps < targetApps) {
    const cIdx = Math.floor(Math.random() * counts.candidateUsers);
    const jIdx = nonDraftJobIndices[Math.floor(Math.random() * nonDraftJobIndices.length)];
    const pairKey = cIdx * counts.jobs + jIdx;
    if (seenAppPairs.has(pairKey)) continue;
    seenAppPairs.add(pairKey);

    const statusCode = pickApplicationStatusCode();
    appCandIdx[plannedApps] = cIdx;
    appJobIdx[plannedApps] = jIdx;
    appStatusCode[plannedApps] = statusCode;
    appliedCountByJob[jIdx] += 1;
    if (statusCode === 4) {
      hiredCountByJob[jIdx] += 1;
    }
    plannedApps += 1;
  }
  seenAppPairs.clear();

  // Stream insert JOBS (~40,000)
  const JOB_STATUS_BY_CODE: JobStatus[] = ['OPEN', 'CLOSED', 'EXPIRED', 'DRAFT'];
  const WORK_MODES_WEIGHTED: JobWorkMode[] = [
    'ONSITE',
    'ONSITE',
    'ONSITE',
    'ONSITE',
    'ONSITE',
    'HYBRID',
    'HYBRID',
    'HYBRID',
    'HYBRID',
    'REMOTE',
    'REMOTE',
  ];

  let insertedJobs = 0;
  let jobBatch: Record<string, unknown>[] = [];

  for (let j = 0; j < counts.jobs; j += 1) {
    const comp = companyMetas[jobCompanyIdx[j]];
    const tmpl = JOB_TEMPLATES[j % JOB_TEMPLATES.length];
    const level = SENIORITY_LEVELS[Math.floor(j / JOB_TEMPLATES.length) % SENIORITY_LEVELS.length];
    const title = `${level} ${tmpl.title} (${comp.city})`;
    const description = `${tmpl.desc} Làm việc tại ${comp.name} - ${comp.city}. Môi trường trẻ trung, thưởng hiệu suất hấp dẫn.`;
    const skills = pickRandomSkills(tmpl.coreSkills, 2);
    const salary_range = pickSalaryRange();
    const work_mode = WORK_MODES_WEIGHTED[j % WORK_MODES_WEIGHTED.length];
    const status = JOB_STATUS_BY_CODE[jobStatusCodes[j]];

    const applied_count = appliedCountByJob[j];
    const hired_count = hiredCountByJob[j];
    const baseQuota = 1 + (j % 8);
    const hiring_quota =
      status === 'OPEN'
        ? Math.max(baseQuota, hired_count + 2)
        : Math.max(baseQuota, hired_count, 1);
    const max_applications = Math.max(30 + (j % 90), applied_count + 10);

    const createdAt = new Date(jobCreatedMs[j]);
    const deadline =
      status === 'EXPIRED'
        ? new Date(nowMs - (1 + (j % 45)) * DAY_MS)
        : new Date(nowMs + (15 + (j % 75)) * DAY_MS);

    const company_snapshot = {
      company_id: comp._id,
      name: comp.name,
      logo_url: comp.logo_url,
      city: comp.city,
    };
    const location = {
      city: comp.city,
      address: comp.address,
    };
    const search_normalized = buildJobSearchNormalized({
      title,
      description,
      company_snapshot,
      skills,
      location,
    });

    jobBatch.push({
      _id: jobIds[j],
      title,
      description,
      search_normalized,
      company_snapshot,
      skills,
      salary_range,
      location,
      work_mode,
      hiring_quota,
      max_applications,
      applied_count,
      hired_count,
      deadline,
      status,
      created_by: jobHrIds[j],
      created_at: createdAt,
      updated_at: createdAt,
    });

    if (jobBatch.length >= batchSize) {
      const res = await db.collection('jobs').insertMany(jobBatch, { ordered: false });
      insertedJobs += res.insertedCount;
      jobBatch = [];
    }
  }
  if (jobBatch.length > 0) {
    const res = await db.collection('jobs').insertMany(jobBatch, { ordered: false });
    insertedJobs += res.insertedCount;
    jobBatch = [];
  }
  console.log(
    `  [4/7] jobs:         ${insertedJobs.toLocaleString()} docs (${((performance.now() - tJobs) / 1000).toFixed(2)}s)`
  );

  // =========================================================
  // 5. APPLICATIONS (~60,000)
  // =========================================================
  const tApps = performance.now();
  interface InterviewCandidateApp {
    application_id: Types.ObjectId;
    job_id: Types.ObjectId;
    company_id: Types.ObjectId;
    interviewer_id: Types.ObjectId;
    candidate_id: Types.ObjectId;
    appStatus: ApplicationStatus;
  }

  const eligibleForInterview: InterviewCandidateApp[] = [];
  let insertedApps = 0;
  let appBatch: Record<string, unknown>[] = [];

  for (let a = 0; a < targetApps; a += 1) {
    const _id = new Types.ObjectId();
    const cIdx = appCandIdx[a];
    const jIdx = appJobIdx[a];
    const status = APP_STATUS_LIST[appStatusCode[a]];
    const candidate_id = candidateIds[cIdx];
    const resume_id = defaultResumeIds[cIdx];
    const job_id = jobIds[jIdx];
    const company_id = companyMetas[jobCompanyIdx[jIdx]]._id;
    const hrId = jobHrIds[jIdx];

    const minCreated = jobCreatedMs[jIdx] + 3_600_000;
    const appliedAtMs =
      minCreated < nowMs
        ? minCreated + Math.floor(Math.random() * (nowMs - minCreated))
        : nowMs - 3_600_000;
    const appliedAt = new Date(appliedAtMs);

    const status_history: Array<{
      status: ApplicationStatus;
      changed_by: Types.ObjectId;
      note: string;
      changed_at: Date;
    }> = [
      {
        status: 'APPLIED',
        changed_by: candidate_id,
        note: 'Ứng viên nộp hồ sơ',
        changed_at: appliedAt,
      },
    ];

    let updatedAt = appliedAt;
    if (status !== 'APPLIED') {
      const nextAt = new Date(Math.min(nowMs, appliedAtMs + 2 * DAY_MS));
      status_history.push({
        status,
        changed_by: status === 'WITHDRAWN' ? candidate_id : hrId,
        note: `Cập nhật trạng thái sang ${status}`,
        changed_at: nextAt,
      });
      updatedAt = nextAt;
    }

    if (
      (status === 'INTERVIEW' || status === 'OFFER' || status === 'HIRED') &&
      eligibleForInterview.length < counts.interviews
    ) {
      eligibleForInterview.push({
        application_id: _id,
        job_id,
        company_id,
        interviewer_id: hrId,
        candidate_id,
        appStatus: status,
      });
    }

    appBatch.push({
      _id,
      candidate_id,
      job_id,
      resume_id,
      company_id,
      cover_letter: 'Kính gửi Quý công ty, em xin ứng tuyển vào vị trí này với tinh thần cầu tiến và sẵn sàng đóng góp.',
      status,
      status_history,
      created_at: appliedAt,
      updated_at: updatedAt,
    });

    if (appBatch.length >= batchSize) {
      const res = await db.collection('applications').insertMany(appBatch, { ordered: false });
      insertedApps += res.insertedCount;
      appBatch = [];
    }
  }
  if (appBatch.length > 0) {
    const res = await db.collection('applications').insertMany(appBatch, { ordered: false });
    insertedApps += res.insertedCount;
    appBatch = [];
  }
  console.log(
    `  [5/7] applications: ${insertedApps.toLocaleString()} docs (${((performance.now() - tApps) / 1000).toFixed(2)}s)`
  );

  // =========================================================
  // 6. SAVED_JOBS (~25,000)
  // =========================================================
  const tSaved = performance.now();
  const seenSavedPairs = new Set<number>();
  const targetSaved = Math.min(counts.savedJobs, counts.candidateUsers * counts.jobs);
  let insertedSaved = 0;
  let savedBatch: Record<string, unknown>[] = [];

  while (seenSavedPairs.size < targetSaved) {
    const cIdx = Math.floor(Math.random() * counts.candidateUsers);
    const jIdx = Math.floor(Math.random() * counts.jobs);
    const pairKey = cIdx * counts.jobs + jIdx;
    if (seenSavedPairs.has(pairKey)) continue;
    seenSavedPairs.add(pairKey);

    savedBatch.push({
      candidate_id: candidateIds[cIdx],
      job_id: jobIds[jIdx],
      created_at: new Date(nowMs - Math.floor(Math.random() * 90) * DAY_MS),
    });

    if (savedBatch.length >= batchSize) {
      const res = await db.collection('saved_jobs').insertMany(savedBatch, { ordered: false });
      insertedSaved += res.insertedCount;
      savedBatch = [];
    }
  }
  if (savedBatch.length > 0) {
    const res = await db.collection('saved_jobs').insertMany(savedBatch, { ordered: false });
    insertedSaved += res.insertedCount;
    savedBatch = [];
  }
  seenSavedPairs.clear();
  console.log(
    `  [6/7] saved_jobs:   ${insertedSaved.toLocaleString()} docs (${((performance.now() - tSaved) / 1000).toFixed(2)}s)`
  );

  // =========================================================
  // 7. INTERVIEWS (~10,000 — bảo đảm 0 đụng độ 2 Partial Unique Index)
  // =========================================================
  const tInterviews = performance.now();
  const baseInterviewDayUtc = Date.UTC(2026, 11, 10); // 2026-12-10T00:00:00.000Z
  const usedInterviewerSlots = new Set<string>();
  const usedCandidateSlots = new Set<string>();
  let insertedInterviews = 0;
  let interviewBatch: Record<string, unknown>[] = [];

  for (let i = 0; i < eligibleForInterview.length; i += 1) {
    const item = eligibleForInterview[i];
    const r = Math.random();
    let status: InterviewStatus;
    if (item.appStatus === 'HIRED' || item.appStatus === 'OFFER') {
      status = r < 0.80 ? 'COMPLETED' : r < 0.90 ? 'SCHEDULED' : 'CANCELLED';
    } else {
      status = r < 0.55 ? 'SCHEDULED' : r < 0.85 ? 'COMPLETED' : 'CANCELLED';
    }

    let dayOffset = i % 120;
    let slotIdx = Math.floor(i / 120) % TIME_SLOTS.length;

    if (status === 'SCHEDULED') {
      const hrStr = item.interviewer_id.toString();
      const candStr = item.candidate_id.toString();
      let attempts = 0;
      while (attempts < 2000) {
        const hrKey = `${hrStr}|${dayOffset}|${slotIdx}`;
        const candKey = `${candStr}|${dayOffset}|${slotIdx}`;
        if (!usedInterviewerSlots.has(hrKey) && !usedCandidateSlots.has(candKey)) {
          usedInterviewerSlots.add(hrKey);
          usedCandidateSlots.add(candKey);
          break;
        }
        slotIdx = (slotIdx + 1) % TIME_SLOTS.length;
        if (slotIdx === 0) dayOffset += 1;
        attempts += 1;
      }
    }

    const interviewDate = new Date(baseInterviewDayUtc + dayOffset * DAY_MS);
    const mode: InterviewMode = i % 3 === 0 ? 'OFFLINE' : 'ONLINE';
    const result: InterviewResult =
      status === 'COMPLETED' ? (i % 4 === 0 ? 'FAIL' : 'PASS') : 'PENDING';
    const createdAt = new Date(nowMs - Math.floor(Math.random() * 30) * DAY_MS);

    interviewBatch.push({
      application_id: item.application_id,
      job_id: item.job_id,
      company_id: item.company_id,
      interviewer_id: item.interviewer_id,
      candidate_id: item.candidate_id,
      interview_date: interviewDate,
      time_slot: TIME_SLOTS[slotIdx],
      mode,
      location_or_link:
        mode === 'ONLINE'
          ? `https://meet.google.com/utt-int-${i + 1}`
          : 'Phòng họp tầng 5 — Tòa nhà Văn phòng Công ty',
      result,
      notes: 'Phỏng vấn chuyên môn kỹ thuật và trao đổi định hướng công việc.',
      status,
      created_at: createdAt,
      updated_at: createdAt,
    });

    if (interviewBatch.length >= batchSize) {
      const res = await db.collection('interviews').insertMany(interviewBatch, { ordered: false });
      insertedInterviews += res.insertedCount;
      interviewBatch = [];
    }
  }
  if (interviewBatch.length > 0) {
    const res = await db.collection('interviews').insertMany(interviewBatch, { ordered: false });
    insertedInterviews += res.insertedCount;
    interviewBatch = [];
  }
  console.log(
    `  [7/7] interviews:   ${insertedInterviews.toLocaleString()} docs (${((performance.now() - tInterviews) / 1000).toFixed(2)}s)`
  );

  // Tổng kết chính xác từ countDocuments()
  const totalElapsedSec = ((performance.now() - totalStart) / 1000).toFixed(2);
  const collectionNames = [
    'companies',
    'users',
    'resumes',
    'jobs',
    'applications',
    'saved_jobs',
    'interviews',
  ];

  let grandTotal = 0;
  console.log('\n=== JOBUTT SEEDING SUMMARY ===');
  for (const name of collectionNames) {
    const cnt = await db.collection(name).countDocuments();
    grandTotal += cnt;
    console.log(`  - ${name.padEnd(14)}: ${cnt.toLocaleString()} documents`);
  }
  console.log(`  -----------------------------------------`);
  console.log(`  TOTAL DOCUMENTS : ${grandTotal.toLocaleString()} documents`);
  console.log(`  TOTAL TIME      : ${totalElapsedSec}s`);
  console.log('===========================================\n');
}

run()
  .catch((err) => {
    console.error('[seed:scale] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDatabase();
  });
