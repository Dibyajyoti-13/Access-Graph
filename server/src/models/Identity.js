import mongoose from 'mongoose';

const identitySchema = new mongoose.Schema(
  {
    identityId: { type: String, required: true, unique: true, trim: true },
    principal: { type: String, required: true, unique: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['user', 'service_account', 'role'],
      required: true,
      default: 'user'
    },
    department: { type: String, default: 'unknown', trim: true },
    status: {
      type: String,
      enum: ['active', 'suspended', 'disabled'],
      default: 'active'
    },
    baselineRoles: { type: [String], default: [] },
    isPrivileged: { type: Boolean, default: false },
    firstSeenAt: { type: Date, default: null },
    lastSeenAt: { type: Date, default: null },
    isSynthetic: { type: Boolean, default: true }
  },
  { timestamps: true }
);

identitySchema.index({ type: 1, isPrivileged: 1 });

export const Identity = mongoose.model('Identity', identitySchema);
