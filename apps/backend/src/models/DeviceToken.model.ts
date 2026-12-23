import { Schema, model } from 'mongoose';

const deviceTokenSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    token: { type: String, required: true, trim: true, maxlength: 4096 },
    platform: { type: String, enum: ['ios', 'android'], required: true },
  },
  { timestamps: true },
);

deviceTokenSchema.index({ token: 1 }, { unique: true });
deviceTokenSchema.index({ userId: 1 });

export const DeviceTokenModel = model('DeviceToken', deviceTokenSchema);
