import { Router } from 'express';
import { getDbStatus } from '../config/db.js';

const router = Router();

router.get('/', (_req, res) => {
  const db = getDbStatus();
  const status = db.connected ? 'ok' : 'degraded';
  res.status(db.connected ? 200 : 503).json({
    service: 'accessgraph-api',
    status,
    dataNotice: 'synthetic-only',
    timestamp: new Date().toISOString(),
    db
  });
});

export default router;
