import mongoose from 'mongoose';

const ingestionBatchSchema = new mongoose.Schema(
  {
    source: { type: String, required: true, trim: true },
    format: { type: String, enum: ['json', 'csv', 'seed'], required: true },
    fileName: { type: String, default: null },
    totalReceived: { type: Number, required: true, default: 0 },
    insertedCount: { type: Number, required: true, default: 0 },
    duplicateCount: { type: Number, required: true, default: 0 },
    errorCount: { type: Number, required: true, default: 0 },
    rowErrors: {
      type: [
        {
          row: { type: Number, required: true },
          message: { type: String, required: true }
        }
      ],
      default: []
    },
    isSynthetic: { type: Boolean, default: true },
    ingestedAt: { type: Date, default: () => new Date() }
  },
  { timestamps: false }
);

export const IngestionBatch = mongoose.model('IngestionBatch', ingestionBatchSchema);
