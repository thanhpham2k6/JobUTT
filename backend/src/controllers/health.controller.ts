import { NextFunction, Request, Response } from 'express';
import { getHealthStatus } from '../services/health.service';

export async function healthCheck(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await getHealthStatus();
    const statusCode = result.database === 'connected' ? 200 : 503;
    res.status(statusCode).json(result);
  } catch (err) {
    next(err);
  }
}
