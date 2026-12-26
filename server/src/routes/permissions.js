import { Router } from 'express';
import { z } from 'zod';
import {
  getEscalations,
  getIdentityPermissionHistory,
  listPermissionChanges
} from '../services/permissionService.js';

const router = Router();

const historyQuerySchema = z.object({
  targetIdentityId: z.string().trim().optional(),
  actorIdentityId: z.string().trim().optional(),
  changeType: z
    .enum(['grant', 'revoke', 'role_attach', 'role_detach', 'policy_modify'])
    .optional(),
  isEscalation: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100)
});

router.get('/history', async (req, res, next) => {
  try {
    const parsed = historyQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid query parameters',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      });
    }

    const changes = await listPermissionChanges(parsed.data);
    return res.json({
      recordKind: 'observed_permission_history',
      dataNotice: 'synthetic-only',
      count: changes.length,
      changes
    });
  } catch (err) {
    next(err);
  }
});

router.get('/identities/:identityId', async (req, res, next) => {
  try {
    const result = await getIdentityPermissionHistory(req.params.identityId);
    if (!result) {
      return res.status(404).json({ error: 'Identity not found' });
    }
    return res.json({ dataNotice: 'synthetic-only', ...result });
  } catch (err) {
    next(err);
  }
});

router.get('/escalations', async (req, res, next) => {
  try {
    const windowSchema = z.coerce.number().int().min(5).max(1440).default(60);
    const parsed = windowSchema.safeParse(req.query.windowMinutes);
    if (!parsed.success) {
      return res.status(400).json({ error: 'windowMinutes must be between 5 and 1440' });
    }

    const escalations = await getEscalations({ windowMinutes: parsed.data });
    return res.json({
      recordKind: 'observed_permission_history',
      dataNotice: 'synthetic-only',
      count: escalations.length,
      escalations
    });
  } catch (err) {
    next(err);
  }
});

export default router;
