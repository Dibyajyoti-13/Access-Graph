import { Router } from 'express';
import { buildAccessGraph } from '../services/graphService.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const identityId =
      typeof req.query.identityId === 'string' && req.query.identityId.trim()
        ? req.query.identityId.trim()
        : undefined;
    const graph = await buildAccessGraph({ identityId });
    return res.json(graph);
  } catch (err) {
    next(err);
  }
});

export default router;
