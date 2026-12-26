import { Router } from 'express';
import { z } from 'zod';
import {
  DETECTION_RULES,
  listFindings,
  runDetectionRules,
  updateFindingStatus
} from '../services/detectionService.js';

const router = Router();

const listQuerySchema = z.object({
  ruleId: z.string().trim().optional(),
  severity: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  status: z.enum(['open', 'investigating', 'resolved', 'dismissed']).optional(),
  actorIdentityId: z.string().trim().optional()
});

const patchStatusSchema = z.object({
  status: z.enum(['open', 'investigating', 'resolved', 'dismissed'])
});

router.get('/rules', (_req, res) => {
  return res.json({ count: DETECTION_RULES.length, rules: DETECTION_RULES });
});

router.post('/run', async (_req, res, next) => {
  try {
    const result = await runDetectionRules();
    return res.status(200).json({ dataNotice: 'synthetic-only', ...result });
  } catch (err) {
    next(err);
  }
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

    const findings = await listFindings(parsed.data);
    return res.json({
      recordKind: 'inferred_finding',
      dataNotice: 'synthetic-only',
      count: findings.length,
      findings
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:findingId/status', async (req, res, next) => {
  try {
    const parsed = patchStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Validation failed',
        details: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
      });
    }

    const updated = await updateFindingStatus(req.params.findingId, parsed.data.status);
    if (!updated) {
      return res.status(404).json({ error: 'Finding not found' });
    }
    return res.json({ recordKind: 'inferred_finding', finding: updated });
  } catch (err) {
    next(err);
  }
});

export default router;
