import { Schema, model } from 'mongoose';

const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    familyId: { type: Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    type: { type: String, required: true, trim: true },
    titleKey: { type: String, required: true, trim: true },
    bodyKey: { type: String, required: true, trim: true },
    params: { type: Schema.Types.Mixed, default: {} },
    entityType: { type: String, default: null },
    entityId: { type: Schema.Types.ObjectId, default: null },
    dedupeKey: { type: String, trim: true },
    isRead: { type: Boolean, default: false, required: true },
    readAt: { type: Date, default: null },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      required: true,
    },
  },
  { timestamps: true },
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index(
  { userId: 1, dedupeKey: 1 },
  { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } },
);
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const NotificationModel = model('Notification', notificationSchema);
