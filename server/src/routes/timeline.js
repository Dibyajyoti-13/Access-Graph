import { Router } from 'express';
import { z } from 'zod';
import { getActivityTimeline } from '../services/correlationService.js';

const router = Router();

const timelineQuerySchema = z.object({
  identityId: z.string().trim().optional(),
  sessionId: z.string().trim().optional(),
  resourceId: z.string().trim().optional(),
  eventType: z.string().trim().optional(),
  outcome: z.enum(['success', 'failure', 'denied', 'unknown']).optional(),
  from: z
    .string()
    .trim()
    .refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid from timestamp')
    .optional(),
  to: z
    .string()
    .trim()
    .refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid to timestamp')
    .optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100)
});

router.get('/', async (req, res, next) => {
  try {
    const parsed = timelineQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid query parameters',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      });
    }

    const timeline = await getActivityTimeline(parsed.data);
    return res.json({ dataNotice: 'synthetic-only', ...timeline });
  } catch (err) {
    next(err);
  }
});

export default router;
