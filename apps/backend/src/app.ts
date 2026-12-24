import cors from 'cors';
import express from 'express';
import mongoSanitize from 'express-mongo-sanitize';
import helmet from 'helmet';
import { env } from './config/env';
import { identifyFirebaseTokenIfPresent } from './middlewares/auth.middleware';
import { errorHandlerMiddleware } from './middlewares/errorHandler.middleware';
import { notFoundMiddleware } from './middlewares/notFound.middleware';
import { requestLoggerMiddleware } from './middlewares/requestLogger.middleware';
import { createApiRateLimiter } from './middlewares/apiRateLimit.middleware';
import { authRouter } from './routes/auth.routes';
import { categoriesRouter } from './routes/categories.routes';
import { dashboardRouter } from './routes/dashboard.routes';
import { documentsRouter } from './routes/documents.routes';
import { expensesRouter } from './routes/expenses.routes';
import { familiesRouter } from './routes/families.routes';
import { healthRouter } from './routes/health.routes';
import { budgetsRouter } from './routes/budgets.routes';
import { reportsRouter } from './routes/reports.routes';
import { usersRouter } from './routes/users.routes';
import { notificationsRouter } from './routes/notifications.routes';
import { publicPagesRouter } from './routes/publicPages.routes';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', env.TRUST_PROXY);
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGINS,
    credentials: true,
  }),
);
app.use(
  identifyFirebaseTokenIfPresent,
  createApiRateLimiter(),
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(mongoSanitize());
app.use(requestLoggerMiddleware);

app.use('/', publicPagesRouter);
app.use('/api/v1/health', healthRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', usersRouter);
app.use('/api/v1/families', familiesRouter);
app.use('/api/v1/categories', categoriesRouter);
app.use('/api/v1/dashboard', dashboardRouter);
app.use('/api/v1/budgets', budgetsRouter);
app.use('/api/v1/reports', reportsRouter);
app.use('/api/v1/documents', documentsRouter);
app.use('/api/v1/expenses', expensesRouter);
app.use('/api/v1/notifications', notificationsRouter);

app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);
