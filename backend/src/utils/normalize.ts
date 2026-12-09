/**
 * Chuẩn hóa chuỗi tiếng Việt sang không dấu, chữ thường, gom khoảng trắng thừa.
 * Dùng để tạo trường `search_normalized` phục vụ tìm kiếm không dấu trên MongoDB.
 */
export function normalizeVietnamese(text: string): string {
  return text
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Chuẩn hóa mảng kỹ năng: trim khoảng trắng, gom khoảng trắng thừa, loại phần tử rỗng
 * và loại bỏ trùng lặp không phân biệt chữ hoa/thường.
 */
export function normalizeSkills(skills: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of skills) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.trim().replace(/\s+/g, ' ');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }

  return result;
}

/**
 * Escape ký tự đặc biệt trước khi truyền chuỗi người dùng vào MongoDB $regex.
 */
export function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
