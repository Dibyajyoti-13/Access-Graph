import { Router } from 'express';
import { z } from 'zod';
import { getSessionDetail, listSessions } from '../services/correlationService.js';

const router = Router();

const listQuerySchema = z.object({
  identityId: z.string().trim().optional(),
  ip: z.string().trim().optional(),
  geo: z.string().trim().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50)
});

router.get('/', async (req, res, next) => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid query parameters',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      });
    }

    const sessions = await listSessions(parsed.data);
    return res.json({
      recordKind: 'observed_session',
      dataNotice: 'synthetic-only',
      count: sessions.length,
      sessions
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:sessionId', async (req, res, next) => {
  try {
    const detail = await getSessionDetail(req.params.sessionId);
    if (!detail) {
      return res.status(404).json({ error: 'Session not found' });
    }
    return res.json({ dataNotice: 'synthetic-only', ...detail });
  } catch (err) {
    next(err);
  }
});

export default router;
