import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authMiddleware, requireFamilyMember } from '../middlewares/auth.middleware';
import { receiveUpload } from '../middlewares/upload.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  emptyBodySchema,
  emptyParamsSchema,
  emptyQuerySchema,
} from '../validators/auth.validators';
import {
  createDocumentSchema,
  documentIdParamsSchema,
  listDocumentsQuerySchema,
  updateDocumentSchema,
} from '../validators/document.validators';
import {
  createDocument,
  deleteDocument,
  getDocument,
  listDocuments,
  updateDocument,
} from '../controllers/documents.controller';

export const documentsRouter = Router();
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

documentsRouter.use(...authMiddleware, requireFamilyMember);
documentsRouter.post(
  '/',
  uploadLimiter,
  receiveUpload,
  validate({ body: createDocumentSchema, params: emptyParamsSchema, query: emptyQuerySchema }),
  createDocument,
);
documentsRouter.get(
  '/',
  validate({ params: emptyParamsSchema, query: listDocumentsQuerySchema }),
  listDocuments,
);
documentsRouter.get(
  '/:id',
  validate({ params: documentIdParamsSchema, query: emptyQuerySchema }),
  getDocument,
);
documentsRouter.patch(
  '/:id',
  uploadLimiter,
  receiveUpload,
  validate({ body: updateDocumentSchema, params: documentIdParamsSchema, query: emptyQuerySchema }),
  updateDocument,
);
documentsRouter.delete(
  '/:id',
  validate({ body: emptyBodySchema, params: documentIdParamsSchema, query: emptyQuerySchema }),
  deleteDocument,
);
