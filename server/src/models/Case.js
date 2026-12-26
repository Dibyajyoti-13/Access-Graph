import mongoose from 'mongoose';

const caseNoteSchema = new mongoose.Schema(
  {
    author: { type: String, required: true, trim: true },
    text: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: () => new Date(), immutable: true }
  },
  { _id: true }
);

const caseSchema = new mongoose.Schema(
  {
    caseId: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium'
    },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'closed'],
      default: 'open',
      index: true
    },
    assignee: { type: String, default: null, trim: true },
    findingIds: { type: [String], default: [] },
    evidenceEventIds: {
      type: [
        {
          source: { type: String, required: true },
          eventId: { type: String, required: true }
        }
      ],
      default: []
    },
    notes: { type: [caseNoteSchema], default: [] },
    tags: { type: [String], default: [] },
    isSynthetic: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const Case = mongoose.model('Case', caseSchema);
