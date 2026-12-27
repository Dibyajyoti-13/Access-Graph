import express from 'express';
import healthRouter from './routes/health.js';
import ingestRouter from './routes/ingest.js';
import eventsRouter from './routes/events.js';
import identitiesRouter from './routes/identities.js';
import sessionsRouter from './routes/sessions.js';
import timelineRouter from './routes/timeline.js';
import permissionsRouter from './routes/permissions.js';
import findingsRouter from './routes/findings.js';
import casesRouter from './routes/cases.js';
import graphRouter from './routes/graph.js';
import { loadEnv } from './config/env.js';

export function createApp(configOverrides = {}) {
  const config = loadEnv(configOverrides);
  const app = express();
  const allowedOrigins = config.CLIENT_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  app.locals.readOnlyDemo = config.READ_ONLY_DEMO;

  // CORS middleware for separated client/server hosting
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  // Read-only demo mode guard for public deployments without auth
  app.use('/api', (req, res, next) => {
    if (
      config.READ_ONLY_DEMO &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())
    ) {
      return res.status(403).json({
        error:
          'Read-only demo mode is enabled. Write operations are disabled on this public deployment.',
        readOnlyDemo: true
      });
    }
    next();
  });

  app.use(express.json({ limit: config.MAX_UPLOAD_BYTES }));
  app.use(express.text({ limit: config.MAX_UPLOAD_BYTES, type: ['text/csv', 'text/plain'] }));

  app.use('/api/health', healthRouter);
  app.use('/api/ingest', ingestRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api/identities', identitiesRouter);
  app.use('/api/sessions', sessionsRouter);
  app.use('/api/timeline', timelineRouter);
  app.use('/api/permissions', permissionsRouter);
  app.use('/api/findings', findingsRouter);
  app.use('/api/cases', casesRouter);
  app.use('/api/graph', graphRouter);

  app.use((req, res) => {
    res.status(404).json({
      error: 'Not found',
      path: req.originalUrl
    });
  });

  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.too.large') {
      return res.status(413).json({
        error: 'Payload too large',
        maxBytes: config.MAX_UPLOAD_BYTES
      });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({
        error: 'Malformed JSON payload'
      });
    }
    const status = err.statusCode ?? 500;
    const message = status >= 500 ? 'Internal server error' : err.message;
    if (config.NODE_ENV !== 'test') {
      console.error(err);
    }
    return res.status(status).json({ error: message });
  });

  return app;
}
