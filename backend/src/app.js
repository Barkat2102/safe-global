// import express from 'express';
// import cors from 'cors';
// import routes from './routes/index.js';
// import { config } from './config/env.js';
// import { securityHeaders, apiLimiter } from './middleware/security.js';

// export function createApp() {
//   const app = express();
//   app.disable('x-powered-by');
//   app.set('trust proxy', config.trustProxy);
//   app.use(securityHeaders);
//   app.use(cors({ origin: (origin, cb) => (!origin || config.corsOrigins.includes(origin) ? cb(null, true) : cb(new Error('Origin not allowed by CORS'))) }));
//   app.use(express.json({ limit: '200kb' }));
//   app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }); // never serve stale package/settings data
//   app.use('/api', apiLimiter);
//   app.use('/api', routes);
//   app.use('/api', (_req, res) => res.status(404).json({ success: false, message: 'Endpoint not found.' }));
//   // eslint-disable-next-line no-unused-vars
//   app.use((err, _req, res, _next) => {
//     const status = err.status || 500;
//     if (status >= 500) console.error(err);
//     res.status(status).json({ success: false, message: status >= 500 ? 'Unexpected server error.' : err.message, ...(err.extra || {}) });
//   });
//   return app;
// }


import express from 'express';
import cors from 'cors';
import routes from './routes/index.js';
import { config } from './config/env.js';
import { securityHeaders, apiLimiter } from './middleware/security.js';
import { HttpError } from './utils/helpers.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(securityHeaders);
  app.use(cors({ origin: (origin, cb) => (!origin || config.corsOrigins.includes(origin) ? cb(null, true) : cb(new Error('Origin not allowed by CORS'))) }));
  app.use(express.json({ limit: '200kb' }));
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }); // never serve stale package/settings data
  app.use('/api', apiLimiter);
  app.use('/api', routes);
  app.use('/api', (_req, res) => res.status(404).json({ success: false, message: 'Endpoint not found.' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    // Our own HttpError messages (e.g. 503 "vault has insufficient SFP liquidity") are safe to show.
    // Unknown errors (RPC / database / bugs) stay hidden behind a generic message.
    const show = status < 500 || err instanceof HttpError;
    res.status(status).json({ success: false, message: show ? err.message : 'Unexpected server error.', ...(err.extra || {}) });
  });
  return app;
}