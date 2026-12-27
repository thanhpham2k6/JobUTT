import { FilterQuery } from 'mongoose';
import { IUserDocument, UserModel } from '../../models/user.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { buildPaginationMeta } from '../../utils/pagination';
import { ListUsersQuery, UpdateUserStatusInput } from './user.schema';

export async function listUsers(query: ListUsersQuery) {
  const filter: FilterQuery<IUserDocument> = {};
  if (query.role) filter.role = query.role;
  if (query.status) filter.status = query.status;

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .select('-password_hash -email_verification_token -email_verification_expires')
      .sort({ created_at: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, query.page, query.limit),
  };
}

export async function getUserById(userId: string, requester: AuthUser) {
  if (requester.role !== 'ADMIN' && requester.id !== userId) {
    throw new AppError(
      'Bạn chỉ có quyền xem thông tin tài khoản của chính mình',
      403,
      'FORBIDDEN'
    );
  }

  const user = await UserModel.findById(userId).select('-password_hash -email_verification_token -email_verification_expires').lean();
  if (!user) {
    throw new AppError('Không tìm thấy người dùng', 404, 'USER_NOT_FOUND');
  }

  return user;
}

export async function updateUserStatus(
  userId: string,
  input: UpdateUserStatusInput,
  requester: AuthUser
) {
  if (requester.id === userId && input.status === 'LOCKED') {
    throw new AppError(
      'Quản trị viên không thể tự khóa tài khoản của chính mình',
      400,
      'CANNOT_LOCK_SELF'
    );
  }

  const updated = await UserModel.findByIdAndUpdate(
    userId,
    { status: input.status },
    { new: true, runValidators: true }
  )
    .select('-password_hash -email_verification_token -email_verification_expires')
    .lean();

  if (!updated) {
    throw new AppError('Không tìm thấy người dùng', 404, 'USER_NOT_FOUND');
  }

  return updated;
}
