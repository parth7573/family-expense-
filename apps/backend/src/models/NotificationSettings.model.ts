import { Schema, model } from 'mongoose';

export interface NotificationPreferences {
  expenses: boolean;
  members: boolean;
  budget: boolean;
  documents: boolean;
  reports: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  expenses: true,
  members: true,
  budget: true,
  documents: true,
  reports: true,
};

const preferencesSchema = new Schema(
  {
    expenses: { type: Boolean, default: true, required: true },
    members: { type: Boolean, default: true, required: true },
    budget: { type: Boolean, default: true, required: true },
    documents: { type: Boolean, default: true, required: true },
    reports: { type: Boolean, default: true, required: true },
  },
  { _id: false },
);

const notificationSettingsSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    preferences: { type: preferencesSchema, default: () => ({}) },
  },
  { timestamps: true },
);

export const NotificationSettingsModel = model('NotificationSettings', notificationSettingsSchema);
