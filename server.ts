/**
 * Local dev server.
 *
 * Mirrors Vercel's /api routing by importing the same handlers the serverless
 * functions use, so `npm run dev` behaves identically to prod.
 * No event watchers, no socket.io — polling only.
 */
// NOTE: dotenv/config MUST be the first import so process.env is populated
// before any module that reads env vars at import time (lib/chain.ts, etc.)
import 'dotenv/config';
import express, { Request, Response } from 'express';
import { createServer } from 'http';
import { createServer as createViteServer } from 'vite';
import path from 'path';

// API handlers (Vercel-style default exports)
import statsHandler from './api/stats';
import leaderboardHandler from './api/leaderboard';
import pointsHandler from './api/points/[address]';
import healthHandler from './api/health';

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  const httpServer = createServer(app);

  // Helper to adapt a Vercel handler to Express. Vercel passes (req, res); both
  // frameworks use the same Node `IncomingMessage`/`ServerResponse` base, so
  // it's a near-direct passthrough — we just forward req.params into req.query.
  const mount = (handler: Function) => async (req: Request, res: Response) => {
    (req as any).query = { ...(req.query || {}), ...(req.params || {}) };
    try {
      await handler(req, res);
    } catch (e: any) {
      console.error('[dev-api]', e?.message);
      res.status(500).json({ error: e?.message || 'handler crashed' });
    }
  };

  app.get('/api/health', mount(healthHandler));
  app.get('/api/stats', mount(statsHandler));
  app.get('/api/leaderboard', mount(leaderboardHandler));
  app.get('/api/points/:address', mount(pointsHandler));

  // Vite SPA middleware
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: 'spa' });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`>>> OctoArc DEX dev server → http://localhost:${PORT}`);
    console.log('>>> API mirrors Vercel /api routes via the same handlers');
  });
}

startServer().catch((e) => { console.error(e); process.exit(1); });
