// Mốc ngày dùng chung giữa API, lịch hiển thị và khóa chống trùng, không
// phụ thuộc timezone của tiến trình Node. Việt Nam dùng UTC+7 quanh năm.
export function interviewDay(value: string): Date | null {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return null;
  const day = new Date(timestamp + 7 * 3600000);
  day.setUTCHours(0, 0, 0, 0);
  return day;
}

// Ca trong ngày làm việc của Việt Nam. Khoảng [bắt đầu, kết thúc) cho phép
// một lịch bắt đầu ngay khi lịch trước kết thúc.
export function normalizeTimeSlot(value: string): string | null {
  const parts = /^([01]?\d|2[0-3]):([0-5]\d)\s*-\s*([01]?\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
  if (!parts) return null;
  const start = parts[1].padStart(2, '0') + ':' + parts[2];
  const end = parts[3].padStart(2, '0') + ':' + parts[4];
  return start < end ? start + '-' + end : null;
}

export function slotMinutes(timeSlot: string): number[] {
  const normalized = normalizeTimeSlot(timeSlot);
  if (!normalized) throw new Error('Khung giờ phỏng vấn không hợp lệ');
  const [start, end] = normalized.split('-').map((time) => {
    const [hour, minute] = time.split(':').map(Number);
    return hour * 60 + minute;
  });
  return Array.from({ length: end - start }, (_, i) => start + i);
}
