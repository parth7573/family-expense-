import { Schema, model, type HydratedDocument } from 'mongoose';

export interface UserFields {
  firebaseUid: string;
  displayName: string;
  email: string;
  phone?: string;
  profileImage?: string;
  language: 'en' | 'hi' | 'gu';
  isActive: boolean;
}

export type UserDocument = HydratedDocument<UserFields>;

const userSchema = new Schema(
  {
    firebaseUid: { type: String, required: true, unique: true, trim: true },
    displayName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true, maxlength: 30 },
    profileImage: { type: String, trim: true },
    language: { type: String, enum: ['en', 'hi', 'gu'], default: 'en', required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const UserModel = model<UserFields>('User', userSchema);
