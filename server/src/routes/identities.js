import { Router } from 'express';
import { z } from 'zod';
import { getIdentityDetail, listIdentities } from '../services/correlationService.js';

const router = Router();

const listQuerySchema = z.object({
  type: z.enum(['user', 'service_account', 'role']).optional(),
  isPrivileged: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().trim().max(100).optional()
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

    const identities = await listIdentities(parsed.data);
    return res.json({
      recordKind: 'observed_identity',
      dataNotice: 'synthetic-only',
      count: identities.length,
      identities
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:identityId', async (req, res, next) => {
  try {
    const detail = await getIdentityDetail(req.params.identityId);
    if (!detail) {
      return res.status(404).json({ error: 'Identity not found' });
    }
    return res.json({ dataNotice: 'synthetic-only', ...detail });
  } catch (err) {
    next(err);
  }
});

export default router;
