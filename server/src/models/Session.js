import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true, trim: true },
    identityId: { type: String, required: true, index: true },
    startedAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
    lastActivityAt: { type: Date, required: true },
    sourceIp: { type: String, default: null },
    userAgent: { type: String, default: null },
    geo: { type: String, default: null },
    authMethod: {
      type: String,
      enum: ['sso', 'mfa', 'api_key', 'assume_role', 'password', 'unknown'],
      default: 'unknown'
    },
    eventCount: { type: Number, default: 0, min: 0 },
    isSynthetic: { type: Boolean, default: true }
  },
  { timestamps: true }
);

sessionSchema.index({ identityId: 1, startedAt: -1 });

export const Session = mongoose.model('Session', sessionSchema);
