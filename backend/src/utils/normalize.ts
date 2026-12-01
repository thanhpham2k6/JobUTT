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
