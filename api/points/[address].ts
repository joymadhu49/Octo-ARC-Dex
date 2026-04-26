import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getUser } from '../../lib/pointsEngine.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const addr = (req.query.address as string) || '';
  if (!/^0x[a-fA-F0-9]{40}$/.test(addr)) {
    return res.status(400).json({ error: 'invalid address' });
  }
  try {
    const user = await getUser(addr);
    res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=30');
    res.status(200).json(user);
  } catch (e: any) {
    console.error('[/api/points] error:', e?.message);
    res.status(500).json({ error: e?.message || 'points failed' });
  }
}
