import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  createFamily,
  getMyFamily,
  joinFamily,
  leaveFamily,
  regenerateInvite,
  removeFamilyMember,
  updateMemberRole,
  updateMyFamily,
} from '../controllers/families.controller';
import {
  authMiddleware,
  requireFamilyAdmin,
  requireFamilyMember,
} from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  emptyBodySchema,
  emptyParamsSchema,
  emptyQuerySchema,
} from '../validators/auth.validators';
import {
  createFamilySchema,
  joinFamilySchema,
  memberIdParamsSchema,
  updateFamilySchema,
  updateMemberRoleSchema,
} from '../validators/family.validators';

export const familiesRouter = Router();

const inviteCodeRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many family code attempts. Please wait and try again.',
    errors: [],
  },
});

familiesRouter.use(...authMiddleware);

familiesRouter.post(
  '/',
  validate({
    body: createFamilySchema,
    params: emptyParamsSchema,
    query: emptyQuerySchema,
  }),
  createFamily,
);
familiesRouter.post(
  '/join',
  inviteCodeRateLimit,
  validate({
    body: joinFamilySchema,
    params: emptyParamsSchema,
    query: emptyQuerySchema,
  }),
  joinFamily,
);
familiesRouter.get(
  '/me',
  validate({ params: emptyParamsSchema, query: emptyQuerySchema }),
  requireFamilyMember,
  getMyFamily,
);
familiesRouter.patch(
  '/me',
  validate({
    body: updateFamilySchema,
    params: emptyParamsSchema,
    query: emptyQuerySchema,
  }),
  requireFamilyMember,
  requireFamilyAdmin,
  updateMyFamily,
);
familiesRouter.post(
  '/me/regenerate-invite',
  validate({
    body: emptyBodySchema,
    params: emptyParamsSchema,
    query: emptyQuerySchema,
  }),
  requireFamilyMember,
  requireFamilyAdmin,
  regenerateInvite,
);
familiesRouter.patch(
  '/me/members/:memberId/role',
  validate({
    body: updateMemberRoleSchema,
    params: memberIdParamsSchema,
    query: emptyQuerySchema,
  }),
  requireFamilyMember,
  requireFamilyAdmin,
  updateMemberRole,
);
familiesRouter.delete(
  '/me/members/:memberId',
  validate({
    body: emptyBodySchema,
    params: memberIdParamsSchema,
    query: emptyQuerySchema,
  }),
  requireFamilyMember,
  requireFamilyAdmin,
  removeFamilyMember,
);
familiesRouter.post(
  '/me/leave',
  validate({
    body: emptyBodySchema,
    params: emptyParamsSchema,
    query: emptyQuerySchema,
  }),
  requireFamilyMember,
  leaveFamily,
);
