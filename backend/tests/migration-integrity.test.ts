import { createInterviewBodySchema } from '../src/modules/interviews/interview.schema';
import { slotMinutes } from '../src/modules/interviews/slot';

// Mô phỏng giao diện của driver, không dùng quyền quản trị trên CSDL của bộ test.
const migration = require('../migrations/20261226000001-data-integrity.js');

function appointment(id: string, changes: Record<string, unknown> = {}) {
  return {
    _id: id, interviewer_id: 'hr-' + id, candidate_id: 'candidate-' + id,
    status: 'SCHEDULED', time_slot: '09:00-10:00',
    interview_date: new Date('2030-08-12T00:00:00Z'), ...changes,
  };
}

function fixture(rows: ReturnType<typeof appointment>[], duplicateCandidate?: string) {
  const session = {
    withTransaction: jest.fn(async (work: () => Promise<void>) => work()),
    endSession: jest.fn(),
  };
  const createIndex = jest.fn();
  const dropIndex = jest.fn();
  const bulkWrite = jest.fn();
  const collection = {
    createIndex, dropIndex, bulkWrite,
    indexExists: jest.fn(async () => true),
    aggregate: jest.fn(() => ({
      next: async () => duplicateCandidate ? { _id: duplicateCandidate, count: 2 } : null,
    })),
    find: jest.fn((filter: { status: string }) => {
      const selected = rows.filter((item) => item.status === filter.status)
        .sort((a, b) => a.interview_date.getTime() - b.interview_date.getTime());
      return {
        sort: () => selected,
        async *[Symbol.asyncIterator]() { yield* selected; },
      };
    }),
  };
  const db = { client: { startSession: () => session }, collection: () => collection };
  return { db, createIndex, dropIndex, bulkWrite, session };
}

describe('Migration lịch phỏng vấn và CV', () => {
  it.each(['interviewer_id', 'candidate_id'])('Dừng trước khi ghi nếu ca sau 500 bản ghi trùng %s', async (role) => {
    const rows = Array.from({ length: 501 }, (_, i) => appointment(String(i)));
    rows.push(appointment('conflict', {
      [role]: rows[0][role as 'candidate_id' | 'interviewer_id'],
      interview_date: new Date('2030-08-12T12:00:00Z'),
      time_slot: '09:59-11:00',
    }));
    const { db, bulkWrite, createIndex, session } = fixture(rows);
    await expect(migration.up(db)).rejects.toThrow(/chồng giờ.*conflict/);
    expect(bulkWrite).not.toHaveBeenCalled();
    expect(createIndex).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('Không tự sửa CV mặc định hoặc lịch sai định dạng', async () => {
    const duplicate = fixture([appointment('A')], 'candidate-2');
    await expect(migration.up(duplicate.db)).rejects.toThrow(/candidate-2.*CV mặc định/);
    expect(duplicate.bulkWrite).not.toHaveBeenCalled();
    expect(duplicate.createIndex).not.toHaveBeenCalled();
    const bad = fixture([appointment('A'), appointment('B', { time_slot: '11:00-09:00' })]);
    await expect(migration.up(bad.db)).rejects.toThrow(/không hợp lệ.*B/);
    expect(bad.bulkWrite).not.toHaveBeenCalled();
    expect(bad.createIndex).not.toHaveBeenCalled();
  });

  it('Migration và API hiểu cùng ngày Việt Nam, giữ giờ gốc và bỏ qua lịch đã hủy hoặc đã chuẩn hóa', async () => {
    const old = appointment('old', {
      time_slot: '9:00 - 10:00',
      interview_date: new Date('2030-08-11T17:00:00Z'),
    });
    const next = appointment('next', {
      interviewer_id: old.interviewer_id, time_slot: '10:00-11:00', slot_minutes: slotMinutes('10:00-11:00'),
    });
    const skipped = appointment('skip', { status: 'CANCELLED', time_slot: 'không xác định' });
    const { db, bulkWrite, createIndex, session } = fixture([next, old, skipped]);
    await migration.up(db);
    const api = createInterviewBodySchema.parse({
      application_id: '0123456789abcdef01234567', mode: 'ONLINE',
      interview_date: old.interview_date.toISOString(), time_slot: old.time_slot,
    });
    expect(api.interview_date.toISOString()).toBe('2030-08-12T00:00:00.000Z');
    expect(api.time_slot).toBe('09:00-10:00');
    expect(bulkWrite).toHaveBeenCalledTimes(1);
    expect(bulkWrite).toHaveBeenCalledWith([{
      updateOne: {
        filter: expect.objectContaining({ _id: 'old', status: 'SCHEDULED' }),
        update: { $set: {
          legacy_slot: { interview_date: old.interview_date, time_slot: old.time_slot },
          interview_date: api.interview_date, time_slot: api.time_slot, slot_minutes: slotMinutes(api.time_slot),
        } },
      },
    }], { session });
    expect(createIndex).toHaveBeenCalledTimes(4);
    expect(createIndex).toHaveBeenCalledWith(
      { candidate_id: 1, interview_date: 1, slot_minutes: 1 },
      expect.objectContaining({ unique: true, partialFilterExpression: { status: 'SCHEDULED' } })
    );
    expect(createIndex).toHaveBeenCalledWith(
      { candidate_id: 1 },
      expect.objectContaining({ unique: true, partialFilterExpression: { is_default: true } })
    );
  });

  it('Chạy lại và rollback không ghi đè hồ sơ hoặc lịch đã chuẩn hóa', async () => {
    const { db, bulkWrite, dropIndex } = fixture([appointment('A', { slot_minutes: slotMinutes('09:00-10:00') })]);
    await migration.up(db);
    await migration.down(db);
    expect(bulkWrite).not.toHaveBeenCalled();
    expect(dropIndex).toHaveBeenCalledTimes(4);
  });
});
