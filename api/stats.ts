import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getStats } from '../lib/pointsEngine.js';

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const stats = await getStats();
    // No CDN cache — pool ratio drifts after every swap and the UI must reflect it fast.
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.status(200).json(stats);
  } catch (e: any) {
    console.error('[/api/stats] error:', e?.message);
    res.status(500).json({ error: e?.message || 'stats failed' });
  }
}
