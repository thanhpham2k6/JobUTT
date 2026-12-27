import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/app-error';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  keyPrefix?: string;
}

/**
 * Giới hạn tần suất nhẹ trong bộ nhớ cho các endpoint nhạy cảm (/api/auth/*).
 * Tự bỏ qua trong môi trường NODE_ENV=test để không cản trở Jest/Stress Test.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, RateLimitBucket>();

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (env.NODE_ENV === 'test' && req.headers['x-enable-rate-limit'] !== 'true') {
      next();
      return;
    }

    const now = Date.now();
    if (buckets.size > 5000) {
      for (const [k, b] of buckets.entries()) {
        if (b.resetAt <= now) buckets.delete(k);
      }
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${options.keyPrefix ?? 'rl'}:${ip}`;
    const existing = buckets.get(key);

    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      next(
        new AppError(
          'Bạn gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.',
          429,
          'TOO_MANY_REQUESTS'
        )
      );
      return;
    }

    next();
  };
}
