import { z } from 'zod';
import { USER_ROLES, USER_STATUSES } from '../../models/user.model';
import { paginationQuerySchema } from '../../utils/pagination';

export const listUsersQuerySchema = paginationQuerySchema.extend({
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
});

export const updateUserStatusBodySchema = z.object({
  status: z.enum(USER_STATUSES, {
    errorMap: () => ({ message: 'Trạng thái phải là ACTIVE hoặc LOCKED' }),
  }),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusBodySchema>;
