import { Router } from 'express';
import {
  getDashboardHomeExtras,
  getDashboardSummary,
  getMonthlyTrend,
} from '../controllers/dashboard.controller';
import { authMiddleware, requireFamilyMember } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { emptyParamsSchema } from '../validators/auth.validators';
import {
  dashboardSummaryQuerySchema,
  monthlyTrendQuerySchema,
} from '../validators/dashboard.validators';

export const dashboardRouter = Router();

dashboardRouter.use(...authMiddleware, requireFamilyMember);

dashboardRouter.get(
  '/summary',
  validate({
    params: emptyParamsSchema,
    query: dashboardSummaryQuerySchema,
  }),
  getDashboardSummary,
);

dashboardRouter.get(
  '/home-extras',
  validate({
    params: emptyParamsSchema,
    query: dashboardSummaryQuerySchema,
  }),
  getDashboardHomeExtras,
);

dashboardRouter.get(
  '/monthly-trend',
  validate({
    params: emptyParamsSchema,
    query: monthlyTrendQuerySchema,
  }),
  getMonthlyTrend,
);
