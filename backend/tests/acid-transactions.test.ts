import request from 'supertest';
import app from '../src/app';
import { connectDatabase, disconnectDatabase } from '../src/config/db';
import { ApplicationModel } from '../src/models/application.model';
import { InterviewModel } from '../src/models/interview.model';
import { JobModel } from '../src/models/job.model';
import {
  assertSeededBaselineIntact,
  CollectionSnapshot,
  getCollectionCounts,
  RegisteredAccount,
  SuiteTracker,
} from './helpers/test-context';

describe('Suite 4 — 3 Luồng Multi-document ACID Transaction, Tranh chấp Promise.all() & Rollback', () => {
  const tracker = new SuiteTracker('acid');
  let baseline: CollectionSnapshot;
  let adminToken: string;
  let hr1: RegisteredAccount;
  let hr2: RegisteredAccount;
  let candidates: Array<{ account: RegisteredAccount; resumeId: string }> = [];
  let flow1JobId: string;
  let flow1WinnerAppIds: string[] = [];

  beforeAll(async () => {
    await connectDatabase();
    baseline = await getCollectionCounts();
    const admin = await tracker.loginAsAdmin();
    adminToken = admin.token;

    hr1 = await tracker.registerAccount({ prefix: 'hr1', role: 'HR', fullName: 'HR ACID 1' });
    hr2 = await tracker.registerAccount({ prefix: 'hr2', role: 'HR', fullName: 'HR ACID 2' });

    await tracker.createVerifiedCompanyForHr(hr1.token, adminToken, {
      prefix: 'ACID1',
      name: `Công ty ACID 1 ${tracker.runTag}`,
    });
    await tracker.createVerifiedCompanyForHr(hr2.token, adminToken, {
      prefix: 'ACID2',
      name: `Công ty ACID 2 ${tracker.runTag}`,
    });

    // Chuẩn bị 6 ứng viên & 6 CV riêng biệt cho các bài test tranh chấp song song
    candidates = [];
    for (let i = 1; i <= 6; i += 1) {
      const acc = await tracker.registerAccount({
        prefix: `cand${i}`,
        role: 'CANDIDATE',
        fullName: `Ứng viên ACID #${i}`,
      });
      const cv = await tracker.createResume(acc.token, {
        title: `CV Ứng viên ACID #${i}`,
      });
      candidates.push({ account: acc, resumeId: cv._id });
    }
  });

  afterAll(async () => {
    try {
      await tracker.cleanup();
      await assertSeededBaselineIntact(baseline);
    } finally {
      await disconnectDatabase();
    }
  });

  it('Luồng 1 (Apply Job ACID): 6 ứng viên nộp đồng thời vào tin max_applications = 3 -> đúng 3x201, 3x409, applied_count = 3', async () => {
    const job = await tracker.createJob(hr1.token, {
      title: `ACID Luồng 1 Nộp CV ${tracker.runTag}`,
      max_applications: 3,
      hiring_quota: 2,
    });
    flow1JobId = job._id;

    // Kiểm tra chặn nộp bằng CV của ứng viên khác (403 RESUME_FORBIDDEN)
    const stolenCvRes = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${candidates[0].account.token}`)
      .send({
        job_id: flow1JobId,
        resume_id: candidates[1].resumeId,
        cover_letter: 'Dùng nhầm CV người khác',
      });
    expect(stolenCvRes.status).toBe(403);
    expect(stolenCvRes.body.code).toBe('RESUME_FORBIDDEN');

    // Bắn song song 6 request nộp đơn cùng lúc
    const responses = await Promise.all(
      candidates.map(({ account, resumeId }) =>
        request(app)
          .post('/api/applications')
          .set('Authorization', `Bearer ${account.token}`)
          .send({
            job_id: flow1JobId,
            resume_id: resumeId,
            cover_letter: `Nộp song song từ ${account.email}`,
          })
      )
    );

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes.length).toBe(3);
    expect(conflicts.length).toBe(3);

    for (const c of conflicts) {
      expect(c.body.code).toBe('MAX_APPLICATIONS_REACHED');
    }

    flow1WinnerAppIds = [];
    for (const s of successes) {
      const appId = s.body.data.application._id as string;
      tracker.trackApplication(appId);
      flow1WinnerAppIds.push(appId);
    }

    // Đối chiếu trực tiếp trên DB: không vượt ngưỡng và không có bản ghi mồ côi
    const [jobDoc, appDocs] = await Promise.all([
      JobModel.findById(flow1JobId).lean(),
      ApplicationModel.find({ job_id: flow1JobId }).lean(),
    ]);

    expect(jobDoc?.applied_count).toBe(3);
    expect(appDocs.length).toBe(3);
    for (const doc of appDocs) {
      expect(doc.status).toBe('APPLIED');
      expect(doc.status_history.length).toBe(1);
      expect(doc.status_history[0].status).toBe('APPLIED');
    }
  });

  it('Luồng 2 (Schedule Interview ACID): đặt trùng ca HR/Ứng viên -> 1x201, 1x409 + Rollback nguyên về APPLIED; CANCELLED giải phóng ca thành công', async () => {
    const [app1Id, app2Id] = flow1WinnerAppIds;
    const interviewDate = '2029-07-20T00:00:00.000Z';
    const timeSlot = '10:00-11:00';

    // 1. Bắn song song 2 lịch phỏng vấn cùng HR1, cùng ngày, cùng ca -> 1 thắng (201), 1 đụng puq_interviews_interviewer_slot (409)
    const [res1, res2] = await Promise.all([
      request(app)
        .post('/api/interviews')
        .set('Authorization', `Bearer ${hr1.token}`)
        .send({
          application_id: app1Id,
          interview_date: interviewDate,
          time_slot: timeSlot,
          mode: 'ONLINE',
          location_or_link: 'https://meet.jobutt.test/acid-slot-1',
        }),
      request(app)
        .post('/api/interviews')
        .set('Authorization', `Bearer ${hr1.token}`)
        .send({
          application_id: app2Id,
          interview_date: interviewDate,
          time_slot: timeSlot,
          mode: 'ONLINE',
          location_or_link: 'https://meet.jobutt.test/acid-slot-2',
        }),
    ]);

    const pair = [
      { appId: app1Id, res: res1 },
      { appId: app2Id, res: res2 },
    ];
    const winner = pair.find((p) => p.res.status === 201);
    const loser = pair.find((p) => p.res.status === 409);

    expect(winner).toBeDefined();
    expect(loser).toBeDefined();
    expect(loser!.res.body.code).toBe('INTERVIEWER_SLOT_CONFLICT');

    const winnerInterviewId = winner!.res.body.data.interview._id as string;
    const winnerCandidateId = winner!.res.body.data.interview.candidate_id as string;
    tracker.trackInterview(winnerInterviewId);

    // Xác minh Rollback trong DB: đơn thua phải giữ nguyên status = APPLIED và status_history.length = 1
    const [winnerAppDoc, loserAppDoc, scheduledCount] = await Promise.all([
      ApplicationModel.findById(winner!.appId).lean(),
      ApplicationModel.findById(loser!.appId).lean(),
      InterviewModel.countDocuments({
        interviewer_id: hr1.user._id,
        interview_date: new Date(interviewDate),
        time_slot: timeSlot,
        status: 'SCHEDULED',
      }),
    ]);

    expect(winnerAppDoc?.status).toBe('INTERVIEW');
    expect(winnerAppDoc?.status_history.length).toBe(2);
    expect(loserAppDoc?.status).toBe('APPLIED');
    expect(loserAppDoc?.status_history.length).toBe(1);
    expect(scheduledCount).toBe(1);

    // 2. Kiểm chứng Partial Unique Index thứ 2 (puq_interviews_candidate_slot):
    // HR2 (công ty khác) đặt lịch cho CÙNG ứng viên đang có lịch SCHEDULED ở khung giờ đó -> 409 CANDIDATE_SLOT_CONFLICT + rollback
    const winnerCandEntry = candidates.find((c) => c.account.user._id === winnerCandidateId)!;
    const job2 = await tracker.createJob(hr2.token, {
      title: `ACID Kiểm tra trùng ca Ứng viên ${tracker.runTag}`,
    });
    const appOnJob2 = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${winnerCandEntry.account.token}`)
      .send({
        job_id: job2._id,
        resume_id: winnerCandEntry.resumeId,
        cover_letter: 'Nộp sang Công ty 2 để test trùng ca ứng viên',
      });
    expect(appOnJob2.status).toBe(201);
    const appOnJob2Id = appOnJob2.body.data.application._id as string;
    tracker.trackApplication(appOnJob2Id);

    const candConflictRes = await request(app)
      .post('/api/interviews')
      .set('Authorization', `Bearer ${hr2.token}`)
      .send({
        application_id: appOnJob2Id,
        interview_date: interviewDate,
        time_slot: timeSlot,
        mode: 'OFFLINE',
        location_or_link: 'Phòng họp B2',
      });
    expect(candConflictRes.status).toBe(409);
    expect(candConflictRes.body.code).toBe('CANDIDATE_SLOT_CONFLICT');

    const appOnJob2AfterRollback = await ApplicationModel.findById(appOnJob2Id).lean();
    expect(appOnJob2AfterRollback?.status).toBe('APPLIED');
    expect(appOnJob2AfterRollback?.status_history.length).toBe(1);

    // 3. Chuyển lịch thắng sang CANCELLED -> Partial Unique Index giải phóng ca -> đặt lại đúng ca đó thành công (201)
    const cancelRes = await request(app)
      .patch(`/api/interviews/${winnerInterviewId}/status`)
      .set('Authorization', `Bearer ${hr1.token}`)
      .send({ status: 'CANCELLED', notes: 'Hủy để giải phóng ca phỏng vấn' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');

    const rescheduleRes = await request(app)
      .post('/api/interviews')
      .set('Authorization', `Bearer ${hr1.token}`)
      .send({
        application_id: loser!.appId,
        interview_date: interviewDate,
        time_slot: timeSlot,
        mode: 'ONLINE',
        location_or_link: 'https://meet.jobutt.test/acid-rescheduled',
      });
    expect(rescheduleRes.status).toBe(201);
    const newInterviewId = rescheduleRes.body.data.interview._id as string;
    tracker.trackInterview(newInterviewId);

    // Đặt lại ca mới cho chính đơn winner (đã ở trạng thái INTERVIEW) -> không ghi lặp mốc INTERVIEW trong status_history
    const secondSlot = '15:30-16:30';
    const winnerRescheduleRes = await request(app)
      .post('/api/interviews')
      .set('Authorization', `Bearer ${hr1.token}`)
      .send({
        application_id: winner!.appId,
        interview_date: interviewDate,
        time_slot: secondSlot,
        mode: 'OFFLINE',
        location_or_link: 'Phòng 302 - Nhà A1 UTT',
      });
    expect(winnerRescheduleRes.status).toBe(201);
    tracker.trackInterview(winnerRescheduleRes.body.data.interview._id as string);

    const winnerAppAfterReschedule = await ApplicationModel.findById(winner!.appId).lean();
    expect(winnerAppAfterReschedule?.status).toBe('INTERVIEW');
    expect(winnerAppAfterReschedule?.status_history.length).toBe(2);
    expect(winnerAppAfterReschedule?.status_history[1].note).toContain('Cập nhật lịch phỏng vấn');

    // Kiểm tra GET /api/interviews (cho cả HR & Candidate) & cập nhật COMPLETED (PASS)
    const hrInterviews = await request(app)
      .get('/api/interviews')
      .query({ job_id: flow1JobId })
      .set('Authorization', `Bearer ${hr1.token}`);
    expect(hrInterviews.status).toBe(200);
    expect(hrInterviews.body.data.length).toBe(3);

    const candInterviews = await request(app)
      .get('/api/interviews')
      .set('Authorization', `Bearer ${winnerCandEntry.account.token}`);
    expect(candInterviews.status).toBe(200);
    expect(candInterviews.body.data.length).toBeGreaterThanOrEqual(1);

    const candApps = await request(app)
      .get('/api/applications')
      .set('Authorization', `Bearer ${winnerCandEntry.account.token}`);
    expect(candApps.status).toBe(200);
    expect(candApps.body.data.length).toBeGreaterThanOrEqual(1);

    const completeRes = await request(app)
      .patch(`/api/interviews/${newInterviewId}/status`)
      .set('Authorization', `Bearer ${hr1.token}`)
      .send({ status: 'COMPLETED', result: 'PASS', notes: 'Đạt yêu cầu chuyên môn' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('COMPLETED');
    expect(completeRes.body.data.result).toBe('PASS');
  });

  it('Luồng 3 (Hire & Auto-Close ACID): 2 request chốt HIRED đồng thời vào suất cuối (hiring_quota = 1) -> 1x200 tự đóng CLOSED, 1x409 + Rollback', async () => {
    const hireJob = await tracker.createJob(hr1.token, {
      title: `ACID Luồng 3 Chốt HIRED ${tracker.runTag}`,
      hiring_quota: 1,
      max_applications: 5,
    });

    // 2 ứng viên nộp đơn hợp lệ
    const applyA = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${candidates[0].account.token}`)
      .send({
        job_id: hireJob._id,
        resume_id: candidates[0].resumeId,
        cover_letter: 'Ứng viên A',
      });
    const applyB = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${candidates[1].account.token}`)
      .send({
        job_id: hireJob._id,
        resume_id: candidates[1].resumeId,
        cover_letter: 'Ứng viên B',
      });
    expect(applyA.status).toBe(201);
    expect(applyB.status).toBe(201);

    const appAId = applyA.body.data.application._id as string;
    const appBId = applyB.body.data.application._id as string;
    tracker.trackApplication(appAId);
    tracker.trackApplication(appBId);

    // Bắn song song 2 request chốt HIRED cùng lúc vào đúng suất cuối cùng
    const [hireResA, hireResB] = await Promise.all([
      request(app)
        .patch(`/api/applications/${appAId}/hire`)
        .set('Authorization', `Bearer ${hr1.token}`)
        .send({ note: 'Chốt ứng viên A' }),
      request(app)
        .patch(`/api/applications/${appBId}/hire`)
        .set('Authorization', `Bearer ${hr1.token}`)
        .send({ note: 'Chốt ứng viên B' }),
    ]);

    const pair = [
      { appId: appAId, res: hireResA },
      { appId: appBId, res: hireResB },
    ];
    const winner = pair.find((p) => p.res.status === 200);
    const loser = pair.find((p) => p.res.status === 409);

    expect(winner).toBeDefined();
    expect(loser).toBeDefined();
    expect(winner!.res.body.data.auto_closed).toBe(true);
    expect(winner!.res.body.data.job.hired_count).toBe(1);
    expect(winner!.res.body.data.job.status).toBe('CLOSED');
    expect(loser!.res.body.code).toBe('HIRING_QUOTA_REACHED');

    // Xác minh DB: job tự đóng CLOSED, đơn thắng = HIRED, đơn thua rollback nguyên về APPLIED
    const [finalJob, winnerApp, loserApp] = await Promise.all([
      JobModel.findById(hireJob._id).lean(),
      ApplicationModel.findById(winner!.appId).lean(),
      ApplicationModel.findById(loser!.appId).lean(),
    ]);

    expect(finalJob?.hired_count).toBe(1);
    expect(finalJob?.status).toBe('CLOSED');

    expect(winnerApp?.status).toBe('HIRED');
    expect(winnerApp?.status_history.some((h) => h.status === 'HIRED')).toBe(true);

    expect(loserApp?.status).toBe('APPLIED');
    expect(loserApp?.status_history.some((h) => h.status === 'HIRED')).toBe(false);
    expect(loserApp?.status_history.length).toBe(1);

    // Không thể chốt lại đơn đã HIRED (409 ALREADY_HIRED)
    const rehire = await request(app)
      .patch(`/api/applications/${winner!.appId}/hire`)
      .set('Authorization', `Bearer ${hr1.token}`)
      .send({ note: 'Chốt trùng' });
    expect(rehire.status).toBe(409);
    expect(rehire.body.code).toBe('ALREADY_HIRED');

    // Không thể nộp đơn vào tin đã tự đóng CLOSED (400 JOB_NOT_OPEN)
    const applyClosed = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${candidates[2].account.token}`)
      .send({
        job_id: hireJob._id,
        resume_id: candidates[2].resumeId,
        cover_letter: 'Nộp sau khi tin đã đóng',
      });
    expect(applyClosed.status).toBe(400);
    expect(applyClosed.body.code).toBe('JOB_NOT_OPEN');
  });
});
