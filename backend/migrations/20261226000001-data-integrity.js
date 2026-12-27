// Một khóa cho mỗi phút trong khoảng [bắt đầu, kết thúc). Các index theo
// time_slot cũ vẫn dùng được và được giữ nguyên khi rollback.
const indexes = [
  ...['interviewer', 'candidate'].map((role) => ({
    collection: 'interviews',
    key: { [role + '_id']: 1, interview_date: 1, slot_minutes: 1 },
    options: {
      name: 'puq_interviews_' + role + '_minutes',
      unique: true,
      partialFilterExpression: { status: 'SCHEDULED' },
    },
  })),
  {
    collection: 'interviews',
    key: { application_id: 1, status: 1 },
    options: { name: 'idx_interviews_application_status' },
  },
  {
    collection: 'resumes',
    key: { candidate_id: 1 },
    options: {
      name: 'puq_resumes_candidate_default',
      unique: true,
      partialFilterExpression: { is_default: true },
    },
  },
];

// Tự chứa để migration vẫn chạy được mà không cần build TypeScript.
function normalizeLegacySlot(doc) {
  const slot = /^([01]?\d|2[0-3]):([0-5]\d)\s*-\s*([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(doc.time_slot).trim());
  const start = slot && Number(slot[1]) * 60 + Number(slot[2]);
  const end = slot && Number(slot[3]) * 60 + Number(slot[4]);
  if (!slot || end <= start || !Number.isFinite(doc.interview_date?.getTime?.())) {
    throw new Error('Vui lòng sửa ca không hợp lệ của lịch ' + doc._id + ' trước khi migrate.');
  }
  // Cùng quy tắc với API: ngày theo giờ Việt Nam, lưu ngày ở UTC 00:00.
  const day = new Date(doc.interview_date.getTime() + 7 * 3600000);
  day.setUTCHours(0, 0, 0, 0);
  return {
    interview_date: day,
    time_slot: slot[1].padStart(2, '0') + ':' + slot[2] + '-' + slot[3].padStart(2, '0') + ':' + slot[4],
    slot_minutes: Array.from({ length: end - start }, (_, i) => start + i),
  };
}

async function preflight(db, session) {
  // Không chọn thay người dùng khi hai CV cùng được đánh dấu mặc định.
  const duplicate = await db.collection('resumes').aggregate([
    { $match: { is_default: true } },
    { $group: { _id: '$candidate_id', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: 1 },
  ], { session }).next();
  if (duplicate) {
    throw new Error('Ứng viên ' + duplicate._id + ' có nhiều CV mặc định. Hãy chọn lại trước khi migrate.');
  }

  const curs = db.collection('interviews').find({ status: 'SCHEDULED' }, {
    session, projection: { interview_date: 1, time_slot: 1, interviewer_id: 1, candidate_id: 1 },
  }).sort({ interview_date: 1, _id: 1 });
  let currentDay;
  const occupied = new Map();
  for await (const doc of curs) {
    const normalized = normalizeLegacySlot(doc);
    const day = normalized.interview_date.getTime();
    if (day !== currentDay) {
      currentDay = day;
      occupied.clear();
    }
    const start = normalized.slot_minutes[0];
    const end = start + normalized.slot_minutes.length;
    for (const role of ['candidate_id', 'interviewer_id']) {
      const key = role + '/' + doc[role];
      const intervals = occupied.get(key) || [];
      const other = intervals.find((item) => start < item.end && item.start < end);
      if (other) {
        throw new Error('Hai lịch chồng giờ: ' + other.id + ' và ' + doc._id + '. Hãy xử lý trước khi migrate.');
      }
      intervals.push({ id: doc._id, start, end });
      occupied.set(key, intervals);
    }
  }
}

async function backfill(interviews, session) {
  const pending = [];
  const curs = interviews.find({ status: 'SCHEDULED' }, {
    session, projection: { interview_date: 1, time_slot: 1, slot_minutes: 1, legacy_slot: 1 },
  });
  for await (const doc of curs) {
    const { interview_date, time_slot, slot_minutes } = normalizeLegacySlot(doc);
    const changes = {};
    if (doc.interview_date.getTime() !== interview_date.getTime() || doc.time_slot !== time_slot) {
      // Giữ giá trị gốc để đối chiếu trong trường hợp lịch cũ lưu cả giờ.
      if (!doc.legacy_slot) {
        changes.legacy_slot = { interview_date: doc.interview_date, time_slot: doc.time_slot };
      }
      Object.assign(changes, { interview_date, time_slot });
    }
    if (!Array.isArray(doc.slot_minutes) || doc.slot_minutes.length !== slot_minutes.length ||
        !slot_minutes.every((minute, i) => doc.slot_minutes[i] === minute)) {
      changes.slot_minutes = slot_minutes;
    }
    if (!Object.keys(changes).length) continue;
    pending.push({ updateOne: {
      filter: { _id: doc._id, status: 'SCHEDULED', time_slot: doc.time_slot, interview_date: doc.interview_date },
      update: { $set: changes },
    } });
    if (pending.length >= 500) await interviews.bulkWrite(pending.splice(0), { session });
  }
  if (pending.length) await interviews.bulkWrite(pending, { session });
}

module.exports = {
  async up(db, client = db.client) {
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        await preflight(db, session);
        await backfill(db.collection('interviews'), session);
      }, { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } });
    } finally {
      await session.endSession();
    }
    // MongoDB tạo index trên collection có dữ liệu ngoài transaction.
    // Các lệnh đều chạy lại được nếu quá trình tạo index bị gián đoạn.
    for (const { collection, key, options } of indexes) {
      await db.collection(collection).createIndex(key, options);
    }
  },

  async down(db) {
    // Giữ dữ liệu và khóa đã tính. Rollback không được ghi đè lịch mới của HR.
    for (const { collection, options } of [...indexes].reverse()) {
      const col = db.collection(collection);
      if (await col.indexExists(options.name)) await col.dropIndex(options.name);
    }
  },
};
