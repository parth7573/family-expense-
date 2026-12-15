import type { DecodedIdToken } from 'firebase-admin/auth';
import type { Types } from 'mongoose';
import type { FamilyRole } from '@family-expense-manager/shared';
import type { UserDocument } from '../models/User.model';

declare global {
  namespace Express {
    interface Request {
      firebaseIdentity?: DecodedIdToken;
      user?: UserDocument;
      familyId?: Types.ObjectId;
      familyRole?: FamilyRole;
    }
  }
}

export {};
