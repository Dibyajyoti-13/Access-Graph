import mongoose from 'mongoose';

const resourceSchema = new mongoose.Schema(
  {
    resourceId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['bucket', 'database', 'secret', 'api', 'repo', 'iam_policy', 'vm', 'other'],
      default: 'other'
    },
    sensitivity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium'
    },
    owner: { type: String, default: 'unknown', trim: true },
    region: { type: String, default: 'global', trim: true },
    tags: { type: [String], default: [] },
    isSynthetic: { type: Boolean, default: true }
  },
  { timestamps: true }
);

resourceSchema.index({ sensitivity: 1, type: 1 });

export const Resource = mongoose.model('Resource', resourceSchema);
