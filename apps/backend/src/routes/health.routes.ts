import { Router } from 'express';
import { getHealth } from '../controllers/health.controller';
import { validate } from '../middlewares/validate.middleware';
import { emptyParamsSchema, emptyQuerySchema } from '../validators/auth.validators';

export const healthRouter = Router();

healthRouter.get('/', validate({ params: emptyParamsSchema, query: emptyQuerySchema }), getHealth);
