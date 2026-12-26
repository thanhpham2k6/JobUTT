import axios, { AxiosError } from 'axios';

export const TOKEN_STORAGE_KEY = 'jobutt_access_token';
export const USER_STORAGE_KEY = 'jobutt_user';

export interface FieldValidationError {
  field: string;
  message: string;
}

export class NormalizedApiError extends Error {
  status: number;
  code: string;
  errors?: FieldValidationError[];
  fields?: string[];
  details?: unknown;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    errors?: FieldValidationError[];
    fields?: string[];
    details?: unknown;
  }) {
    super(params.message);
    this.name = 'NormalizedApiError';
    this.status = params.status;
    this.code = params.code;
    this.errors = params.errors;
    this.fields = params.fields;
    this.details = params.details;
  }
}

interface BackendErrorPayload {
  success?: false;
  code?: string;
  message?: string;
  errors?: FieldValidationError[];
  fields?: string[];
  details?: unknown;
}

const baseURL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export const axiosClient = axios.create({
  baseURL,
  timeout: 20_000,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => {
    const contentType = String(response.headers?.['content-type'] ?? '');
    if (
      contentType.includes('text/html') ||
      (typeof response.data === 'string' && response.data.trimStart().startsWith('<'))
    ) {
      return Promise.reject(
        new NormalizedApiError({
          status: 503,
          code: 'API_NOT_CONFIGURED',
          message:
            'Chưa kết nối máy chủ Backend Cloud (VITE_API_BASE_URL). Giao diện trên Vercel đã sẵn sàng — hãy cấu hình Backend & MongoDB Atlas để tải dữ liệu thực.',
        })
      );
    }
    return response;
  },
  (error: AxiosError<BackendErrorPayload>) => {
    const status = error.response?.status ?? 0;
    const payload = error.response?.data;

    let message =
      payload?.message ||
      (status === 0
        ? 'Không thể kết nối tới máy chủ. Vui lòng thử lại sau.'
        : error.message || 'Đã xảy ra lỗi không xác định');

    if (payload?.errors && payload.errors.length > 0) {
      const firstIssues = payload.errors
        .slice(0, 3)
        .map((e) => (e.field ? `${e.field}: ${e.message}` : e.message))
        .join(' | ');
      message = `${message} (${firstIssues})`;
    }

    const code =
      payload?.code ||
      (status === 401
        ? 'UNAUTHORIZED'
        : status === 403
          ? 'FORBIDDEN'
          : status === 409
            ? 'CONFLICT'
            : status === 400
              ? 'BAD_REQUEST'
              : 'NETWORK_ERROR');

    return Promise.reject(
      new NormalizedApiError({
        status,
        code,
        message,
        errors: payload?.errors,
        fields: payload?.fields,
        details: payload?.details,
      })
    );
  }
);

export function extractErrorInfo(err: unknown): {
  status: number;
  code: string;
  message: string;
  badge: string;
} {
  if (err instanceof NormalizedApiError) {
    return {
      status: err.status,
      code: err.code,
      message: err.message,
      badge: err.status > 0 ? `HTTP ${err.status} · ${err.code}` : err.code,
    };
  }
  if (err instanceof Error) {
    return {
      status: 0,
      code: 'CLIENT_ERROR',
      message: err.message,
      badge: 'CLIENT_ERROR',
    };
  }
  return {
    status: 0,
    code: 'UNKNOWN_ERROR',
    message: 'Đã xảy ra lỗi không xác định',
    badge: 'UNKNOWN_ERROR',
  };
}
