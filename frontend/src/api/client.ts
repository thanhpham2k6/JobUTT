import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';

export const TOKEN_STORAGE_KEY = 'jobutt_access_token';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractApiError(err: unknown): {
  status?: number;
  code?: string;
  message: string;
} {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    const data = err.response?.data as
      | {
          code?: string;
          message?: string;
          errors?: { field?: string; message?: string }[];
        }
      | undefined;

    if (data?.errors && data.errors.length > 0) {
      const detail = data.errors
        .map((e) => (e.field ? `${e.field}: ${e.message}` : e.message))
        .join(' · ');
      return {
        status,
        code: data.code,
        message: `${data.message || 'Dữ liệu không hợp lệ'} (${detail})`,
      };
    }

    if (data?.message) {
      return { status, code: data.code, message: data.message };
    }

    if (err.code === 'ERR_NETWORK') {
      return {
        message:
          'Không kết nối được tới Backend API (http://localhost:5000). Hãy kiểm tra server Node.js đã chạy chưa.',
      };
    }

    return { status, message: err.message || 'Có lỗi xảy ra khi gọi API' };
  }

  return {
    message: err instanceof Error ? err.message : 'Lỗi không xác định',
  };
}
