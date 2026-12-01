import { Router } from 'express';
import {
  authenticate,
  authorizeRoles,
  requireCompanyOwnership,
} from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';
import { idParamSchema } from '../../utils/pagination';
import * as companyController from './company.controller';
import {
  createCompanyBodySchema,
  listCompaniesQuerySchema,
  updateCompanyBodySchema,
  verifyCompanyBodySchema,
} from './company.schema';

const router = Router();

router.get('/', validate({ query: listCompaniesQuerySchema }), companyController.listCompanies);

router.get('/:id', validate({ params: idParamSchema }), companyController.getCompanyById);

router.post(
  '/',
  authenticate,
  authorizeRoles('HR'),
  validate({ body: createCompanyBodySchema }),
  companyController.createCompany
);

router.patch(
  '/:id',
  authenticate,
  authorizeRoles('HR', 'ADMIN'),
  validate({ params: idParamSchema, body: updateCompanyBodySchema }),
  requireCompanyOwnership((req) => req.params.id),
  companyController.updateCompany
);

router.patch(
  '/:id/verify',
  authenticate,
  authorizeRoles('ADMIN'),
  validate({ params: idParamSchema, body: verifyCompanyBodySchema }),
  companyController.verifyCompany
);

export default router;
