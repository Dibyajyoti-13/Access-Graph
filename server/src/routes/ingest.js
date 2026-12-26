import { Router } from 'express';
import { z } from 'zod';
import { IngestionBatch } from '../models/index.js';
import { parseCsv } from '../services/csvParser.js';
import { ingestEvents, seedSyntheticData } from '../services/ingestionService.js';

const router = Router();

const jsonIngestSchema = z.object({
  source: z.string().trim().min(1).max(100).default('upload-json'),
  fileName: z.string().trim().max(200).optional(),
  isSynthetic: z.boolean().default(true),
  events: z.array(z.record(z.unknown())).min(1, 'events array must not be empty').max(5000)
});

const csvJsonWrapperSchema = z.object({
  source: z.string().trim().min(1).max(100).default('upload-csv'),
  fileName: z.string().trim().max(200).optional(),
  isSynthetic: z.boolean().default(true),
  csv: z.string().min(1, 'csv content must not be empty')
});

router.post('/json', async (req, res, next) => {
  try {
    const parsed = jsonIngestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message
        }))
      });
    }

    const result = await ingestEvents({
      source: parsed.data.source,
      format: 'json',
      fileName: parsed.data.fileName ?? null,
      records: parsed.data.events,
      isSynthetic: parsed.data.isSynthetic
    });

    return res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/csv', async (req, res, next) => {
  try {
    let source = 'upload-csv';
    let fileName = null;
    let isSynthetic = true;
    let csvText = '';

    if (typeof req.body === 'string') {
      csvText = req.body;
      source = typeof req.query.source === 'string' && req.query.source.trim()
        ? req.query.source.trim()
        : 'upload-csv';
      fileName = typeof req.query.fileName === 'string' && req.query.fileName.trim()
        ? req.query.fileName.trim()
        : null;
    } else {
      const parsed = csvJsonWrapperSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          error: 'Validation failed',
          details: parsed.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message
          }))
        });
      }
      source = parsed.data.source;
      fileName = parsed.data.fileName ?? null;
      isSynthetic = parsed.data.isSynthetic;
      csvText = parsed.data.csv;
    }

    let records;
    try {
      records = parseCsv(csvText);
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }

    if (records.length === 0) {
      return res.status(400).json({ error: 'CSV contains no data rows' });
    }
    if (records.length > 5000) {
      return res.status(400).json({ error: 'CSV exceeds maximum of 5000 rows per upload' });
    }

    const result = await ingestEvents({
      source,
      format: 'csv',
      fileName,
      records,
      isSynthetic
    });

    return res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/seed', async (_req, res, next) => {
  try {
    const result = await seedSyntheticData();
    return res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/batches', async (_req, res, next) => {
  try {
    const batches = await IngestionBatch.find().sort({ ingestedAt: -1 }).limit(50).lean();
    return res.json({ count: batches.length, dataNotice: 'synthetic-only', batches });
  } catch (err) {
    next(err);
  }
});

export default router;
