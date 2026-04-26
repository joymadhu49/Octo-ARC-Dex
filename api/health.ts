import type { VercelRequest, VercelResponse } from '@vercel/node';
import { POOL_ADDRESS, ZERO_ADDRESS, publicClient } from '../lib/chain.js';

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  let chainId: number | null = null;
  try { chainId = await publicClient.getChainId(); } catch {}
  res.status(200).json({
    status: 'alive',
    chainId,
    poolConfigured: POOL_ADDRESS !== ZERO_ADDRESS,
    pool: POOL_ADDRESS,
    hasKV: !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN),
  });
}
