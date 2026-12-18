import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  exportMonthlyCsv,
  exportMonthlyPdf,
  getMonthlyReport,
  getYearlyReport,
} from '../controllers/reports.controller';
import { authMiddleware, requireFamilyMember } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { emptyParamsSchema } from '../validators/auth.validators';
import {
  monthlyReportQuerySchema,
  yearlyReportQuerySchema,
} from '../validators/budget.validators';

export const reportsRouter = Router();
const exportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

reportsRouter.use(...authMiddleware, requireFamilyMember);
reportsRouter.get(
  '/monthly',
  validate({ params: emptyParamsSchema, query: monthlyReportQuerySchema }),
  getMonthlyReport,
);
reportsRouter.get(
  '/yearly',
  validate({ params: emptyParamsSchema, query: yearlyReportQuerySchema }),
  getYearlyReport,
);
reportsRouter.get(
  '/monthly/export.csv',
  exportLimiter,
  validate({ params: emptyParamsSchema, query: monthlyReportQuerySchema }),
  exportMonthlyCsv,
);
reportsRouter.get(
  '/monthly/export.pdf',
  exportLimiter,
  validate({ params: emptyParamsSchema, query: monthlyReportQuerySchema }),
  exportMonthlyPdf,
);
