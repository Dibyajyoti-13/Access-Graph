import mongoose from 'mongoose';
import { enforceAppendOnly } from './plugins/appendOnly.js';

const permissionChangeSchema = new mongoose.Schema(
  {
    changeId: { type: String, required: true, unique: true, trim: true },
    source: { type: String, required: true, trim: true },
    sourceEventId: { type: String, required: true, trim: true },
    occurredAt: { type: Date, required: true, index: true },
    ingestedAt: { type: Date, required: true, default: () => new Date(), immutable: true },
    actorIdentityId: { type: String, required: true, index: true },
    targetIdentityId: { type: String, required: true, index: true },
    resourceId: { type: String, default: null },
    changeType: {
      type: String,
      enum: ['grant', 'revoke', 'role_attach', 'role_detach', 'policy_modify'],
      required: true
    },
    permission: { type: String, required: true, trim: true },
    previousState: { type: [String], default: [] },
    newState: { type: [String], default: [] },
    isEscalation: { type: Boolean, default: false, index: true },
    reason: { type: String, default: null },
    isSynthetic: { type: Boolean, default: true }
  },
  {
    timestamps: false,
    versionKey: false
  }
);

permissionChangeSchema.index({ source: 1, sourceEventId: 1, permission: 1 }, { unique: true });
permissionChangeSchema.index({ targetIdentityId: 1, occurredAt: -1 });

enforceAppendOnly(permissionChangeSchema, 'PermissionChange');

export const PermissionChange = mongoose.model('PermissionChange', permissionChangeSchema);
