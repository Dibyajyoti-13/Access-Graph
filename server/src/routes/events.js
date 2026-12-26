import { Router } from 'express';
import { z } from 'zod';
import { Event } from '../models/index.js';

const router = Router();

const listQuerySchema = z.object({
  source: z.string().trim().optional(),
  identityId: z.string().trim().optional(),
  sessionId: z.string().trim().optional(),
  resourceId: z.string().trim().optional(),
  eventType: z.string().trim().optional(),
  outcome: z.enum(['success', 'failure', 'denied', 'unknown']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50)
});

router.get('/', async (req, res, next) => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid query parameters',
        details: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message
        }))
      });
    }

    const q = parsed.data;
    const filter = {};
    if (q.source) filter.source = q.source;
    if (q.identityId) filter['actor.identityId'] = q.identityId;
    if (q.sessionId) filter.sessionId = q.sessionId;
    if (q.resourceId) filter['resource.resourceId'] = q.resourceId;
    if (q.eventType) filter.eventType = q.eventType;
    if (q.outcome) filter.outcome = q.outcome;

    const events = await Event.find(filter)
      .sort({ occurredAt: -1 })
      .limit(q.limit)
      .lean();

    return res.json({
      recordKind: 'observed_event',
      dataNotice: 'synthetic-only',
      count: events.length,
      events
    });
  } catch (err) {
    next(err);
  }
});

export default router;
