import mongoose from 'mongoose';

const evidenceRefSchema = new mongoose.Schema(
  {
    source: { type: String, required: true },
    eventId: { type: String, required: true }
  },
  { _id: false }
);

const findingSchema = new mongoose.Schema(
  {
    findingId: { type: String, required: true, unique: true, trim: true },
    recordKind: {
      type: String,
      enum: ['inferred_finding'],
      default: 'inferred_finding',
      immutable: true
    },
    ruleId: { type: String, required: true, index: true },
    ruleName: { type: String, required: true },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      required: true,
      index: true
    },
    confidence: { type: Number, min: 0, max: 1, required: true },
    status: {
      type: String,
      enum: ['open', 'investigating', 'resolved', 'dismissed'],
      default: 'open',
      index: true
    },
    summary: { type: String, required: true },
    rationale: { type: String, required: true },
    actorIdentityId: { type: String, required: true, index: true },
    sessionIds: { type: [String], default: [] },
    resourceIds: { type: [String], default: [] },
    evidenceEventIds: { type: [evidenceRefSchema], default: [] },
    detectedAt: { type: Date, required: true, default: () => new Date() },
    isSynthetic: { type: Boolean, default: true }
  },
  { timestamps: true }
);

findingSchema.index({ ruleId: 1, actorIdentityId: 1, status: 1 });

export const Finding = mongoose.model('Finding', findingSchema);
