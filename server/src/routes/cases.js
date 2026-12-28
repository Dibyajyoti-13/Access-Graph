import { Router } from 'express';
import { z } from 'zod';
import { Case, Event, Finding } from '../models/index.js';

const router = Router();

const CASE_STATUS_VALUES = ['open', 'in_progress', 'closed'];

const STATUS_FILTER_LITERALS = new Map([
  ['open', 'open'],
  ['in_progress', 'in_progress'],
  ['closed', 'closed']
]);

const listCasesQuerySchema = z
  .object({
    status: z.enum(CASE_STATUS_VALUES).optional()
  })
  .strict();

const caseIdParamSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9_-]+$/, 'Invalid caseId format');

const createCaseSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(2000).default(''),
  severity: z.enum(['low', 'medium', 'high', 'critical']).default('medium'),
  assignee: z.string().trim().max(100).nullable().optional(),
  findingIds: z.array(z.string().trim().min(1)).default([]),
  evidenceEventIds: z
    .array(z.object({ source: z.string().trim().min(1), eventId: z.string().trim().min(1) }))
    .default([]),
  tags: z.array(z.string().trim().min(1).max(40)).default([])
});

const patchCaseSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  status: z.enum(['open', 'in_progress', 'closed']).optional(),
  assignee: z.string().trim().max(100).nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).optional()
});

const addNoteSchema = z.object({
  author: z.string().trim().min(1).max(80).default('investigator'),
  text: z.string().trim().min(1).max(2000)
});

router.get('/', async (req, res, next) => {
  try {
    const parsed = listCasesQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid query parameters',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      });
    }

    const safeStatus = parsed.data.status
      ? STATUS_FILTER_LITERALS.get(parsed.data.status)
      : undefined;
    const filter = safeStatus ? { status: safeStatus } : {};

    const cases = await Case.find(filter).sort({ updatedAt: -1 }).lean();
    return res.json({ dataNotice: 'synthetic-only', count: cases.length, cases });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = createCaseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      });
    }

    const caseId = `CASE-${Date.now().toString(36).toUpperCase()}`;
    const created = await Case.create({
      caseId,
      ...parsed.data,
      status: 'open',
      isSynthetic: true
    });

    return res.status(201).json({ dataNotice: 'synthetic-only', case: created.toObject() });
  } catch (err) {
    next(err);
  }
});

router.get('/:caseId', async (req, res, next) => {
  try {
    const idParsed = caseIdParamSchema.safeParse(req.params.caseId);
    if (!idParsed.success) {
      return res.status(400).json({ error: 'Invalid caseId parameter' });
    }
    const doc = await Case.findOne({ caseId: idParsed.data }).lean();
    if (!doc) return res.status(404).json({ error: 'Case not found' });

    const findings = doc.findingIds.length
      ? await Finding.find({ findingId: { $in: doc.findingIds } }).lean()
      : [];

    const evidenceEvents = doc.evidenceEventIds.length
      ? await Event.find({
          $or: doc.evidenceEventIds.map((ref) => ({ source: ref.source, eventId: ref.eventId }))
        })
          .sort({ occurredAt: 1 })
          .lean()
      : [];

    return res.json({ dataNotice: 'synthetic-only', case: doc, findings, evidenceEvents });
  } catch (err) {
    next(err);
  }
});

router.patch('/:caseId', async (req, res, next) => {
  try {
    const idParsed = caseIdParamSchema.safeParse(req.params.caseId);
    if (!idParsed.success) {
      return res.status(400).json({ error: 'Invalid caseId parameter' });
    }
    const parsed = patchCaseSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      });
    }

    const updated = await Case.findOneAndUpdate(
      { caseId: idParsed.data },
      { $set: parsed.data },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Case not found' });
    return res.json({ dataNotice: 'synthetic-only', case: updated });
  } catch (err) {
    next(err);
  }
});

router.post('/:caseId/notes', async (req, res, next) => {
  try {
    const idParsed = caseIdParamSchema.safeParse(req.params.caseId);
    if (!idParsed.success) {
      return res.status(400).json({ error: 'Invalid caseId parameter' });
    }
    const parsed = addNoteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      });
    }

    const updated = await Case.findOneAndUpdate(
      { caseId: idParsed.data },
      {
        $push: {
          notes: {
            author: parsed.data.author,
            text: parsed.data.text,
            createdAt: new Date()
          }
        }
      },
      { new: true }
    ).lean();
    if (!updated) return res.status(404).json({ error: 'Case not found' });
    return res.status(201).json({ dataNotice: 'synthetic-only', case: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
