import express from 'express';
import healthRouter from './routes/health.js';
import ingestRouter from './routes/ingest.js';
import eventsRouter from './routes/events.js';
import { loadEnv } from './config/env.js';

export function createApp(configOverrides = {}) {
  const config = loadEnv(configOverrides);
  const app = express();

  // Minimal CORS middleware for local client/server separation (no extra dependency)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && origin === config.CLIENT_ORIGIN) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    next();
  });

  app.use(express.json({ limit: config.MAX_UPLOAD_BYTES }));
  app.use(express.text({ limit: config.MAX_UPLOAD_BYTES, type: ['text/csv', 'text/plain'] }));

  app.use('/api/health', healthRouter);
  app.use('/api/ingest', ingestRouter);
  app.use('/api/events', eventsRouter);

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
