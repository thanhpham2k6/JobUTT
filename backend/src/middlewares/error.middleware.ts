import { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { env } from '../config/env';
import { AppError } from '../utils/app-error';

interface MongoDriverError extends Error {
  code?: number;
  keyPattern?: Record<string, unknown>;
  keyValue?: Record<string, unknown>;
  errInfo?: unknown;
}

export const notFoundMiddleware: RequestHandler = (req, _res, next) => {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
};

export const errorMiddleware: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Dữ liệu đầu vào không hợp lệ',
      errors: err.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  const mongoErr = err as MongoDriverError;

  if (mongoErr && mongoErr.code === 11000) {
    const duplicatedFields = mongoErr.keyPattern
      ? Object.keys(mongoErr.keyPattern)
      : mongoErr.keyValue
        ? Object.keys(mongoErr.keyValue)
        : [];

    res.status(409).json({
      success: false,
      code: 'DUPLICATE_KEY',
      message:
        duplicatedFields.length > 0
          ? `Giá trị bị trùng ở trường: ${duplicatedFields.join(', ')}`
          : 'Dữ liệu bị trùng khóa duy nhất',
      fields: duplicatedFields,
    });
    return;
  }

  if (mongoErr && mongoErr.code === 121) {
    res.status(400).json({
      success: false,
      code: 'SCHEMA_VALIDATION_ERROR',
      message: 'Dữ liệu vi phạm ràng buộc $jsonSchema của MongoDB',
      details: mongoErr.errInfo ?? mongoErr.message,
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    res.status(400).json({
      success: false,
      code: 'MONGOOSE_VALIDATION_ERROR',
      message: 'Dữ liệu không thỏa mãn ràng buộc Mongoose Schema',
      errors: Object.values(err.errors).map((e) => ({
        field: e.path,
        message: e.message,
      })),
    });
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    res.status(400).json({
      success: false,
      code: 'INVALID_ID',
      message: `Giá trị không hợp lệ cho trường ${err.path}`,
    });
    return;
  }

  const message =
    env.NODE_ENV === 'production'
      ? 'Lỗi máy chủ nội bộ'
      : err instanceof Error
        ? err.message
        : 'Lỗi máy chủ nội bộ';

  res.status(500).json({
    success: false,
    code: 'INTERNAL_SERVER_ERROR',
    message,
  });
};
