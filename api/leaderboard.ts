import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getLeaderboard } from '../lib/pointsEngine.js';

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const rows = await getLeaderboard(20);
    res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=30');
    res.status(200).json(rows);
  } catch (e: any) {
    console.error('[/api/leaderboard] error:', e?.message);
    res.status(500).json({ error: e?.message || 'leaderboard failed' });
  }
}
