import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getStats } from '../lib/pointsEngine';

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  try {
    const stats = await getStats();
    res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=30');
    res.status(200).json(stats);
  } catch (e: any) {
    console.error('[/api/stats] error:', e?.message);
    res.status(500).json({ error: e?.message || 'stats failed' });
  }
}
