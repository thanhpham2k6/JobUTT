import { Router } from 'express';
import { healthCheck } from '../controllers/health.controller';
import analyticsRoutes from '../modules/analytics/analytics.route';
import applicationRoutes from '../modules/applications/application.route';
import authRoutes from '../modules/auth/auth.route';
import companyRoutes from '../modules/companies/company.route';
import interviewRoutes from '../modules/interviews/interview.route';
import jobRoutes from '../modules/jobs/job.route';
import resumeRoutes from '../modules/resumes/resume.route';
import savedJobRoutes from '../modules/saved-jobs/saved-job.route';
import userRoutes from '../modules/users/user.route';

const router = Router();

router.get('/health', healthCheck);

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/companies', companyRoutes);
router.use('/jobs', jobRoutes);
router.use('/resumes', resumeRoutes);
router.use('/saved-jobs', savedJobRoutes);
router.use('/applications', applicationRoutes);
router.use('/interviews', interviewRoutes);
router.use('/analytics', analyticsRoutes);

export default router;
