/**
 * Stateless points engine for Vercel serverless.
 *
 * Model:
 *   - Each API call calls `ingest()` first: reads LAST_BLOCK from KV, pulls pool
 *     event logs from there to latest, updates affected users' state, persists.
 *   - Idempotent: every call is safe to retry, LAST_BLOCK only advances after
 *     successful persist.
 *   - LP points accrue continuously while shares > 0 (computed on-read).
 *   - Swap points: +1 per 1 USDC of swap volume, credited immediately.
 *
 * KV schema:
 *   meta:lastBlock                  → bigint as string
 *   meta:fromBlock                  → bigint (optional) start-of-history block
 *   users                           → SET of lowercase addresses
 *   user:{addr}                     → { shares, firstAddAt, lastAccrualAt, points, totalDaysActive }
 */
import { parseAbiItem, formatUnits, type Log } from 'viem';
import { publicClient, POOL_ADDRESS, USDC_DECIMALS, ZERO_ADDRESS } from './chain.js';
import { getKV, type KV } from './kv.js';

export interface UserState {
  shares: string;          // bigint as string (KV is JSON-safe)
  firstAddAt: number;      // unix seconds; 0 when shares == 0
  lastAccrualAt: number;   // unix seconds
  points: number;
  totalDaysActive: number;
}

const POINTS_PER_DAY_PER_1K = 10;
const MAX_BLOCKS_PER_INGEST = 5_000n; // safety cap per API call (RPC-friendly)
// Only ingest events from the pool's deployment era; override with POOL_FROM_BLOCK env.
const DEFAULT_FROM_BLOCK = BigInt(process.env.POOL_FROM_BLOCK || '0');

const LIQUIDITY_ADDED = parseAbiItem(
  'event LiquidityAdded(address indexed user, uint256 usdcAmt, uint256 eurcAmt, uint256 sharesMinted, uint256 timestamp)',
);
const LIQUIDITY_REMOVED = parseAbiItem(
  'event LiquidityRemoved(address indexed user, uint256 usdcAmt, uint256 eurcAmt, uint256 sharesBurned, uint256 timestamp)',
);
const SWAP = parseAbiItem(
  'event Swap(address indexed user, bool indexed usdcIn, uint256 amountIn, uint256 amountOut, uint256 timestamp)',
);

function newState(): UserState {
  const now = Math.floor(Date.now() / 1000);
  return { shares: '0', firstAddAt: 0, lastAccrualAt: now, points: 0, totalDaysActive: 0 };
}

/** Add time-based LP accrual up to `atSec`. */
export function accrue(state: UserState, atSec = Math.floor(Date.now() / 1000)): UserState {
  const shares = BigInt(state.shares);
  if (shares === 0n) {
    return { ...state, lastAccrualAt: atSec };
  }
  const elapsedSec = atSec - state.lastAccrualAt;
  if (elapsedSec <= 0) return state;
  const days = elapsedSec / 86400;
  const shareUnits = Number(shares) / 1e18;
  return {
    ...state,
    points: state.points + POINTS_PER_DAY_PER_1K * (shareUnits / 1000) * days,
    totalDaysActive: state.totalDaysActive + days,
    lastAccrualAt: atSec,
  };
}

async function loadUser(kv: KV, addr: string): Promise<UserState> {
  const u = await kv.get<UserState>(`user:${addr.toLowerCase()}`);
  return u ?? newState();
}

async function saveUser(kv: KV, addr: string, state: UserState) {
  const k = addr.toLowerCase();
  await kv.set(`user:${k}`, state);
  await kv.sadd('users', k);
}

/** Pull pool logs forward from last-known block; update affected users. */
export async function ingest(): Promise<{ fromBlock: bigint; toBlock: bigint; processed: number }> {
  if (POOL_ADDRESS === ZERO_ADDRESS) {
    return { fromBlock: 0n, toBlock: 0n, processed: 0 };
  }

  const kv = getKV();
  const latest = await publicClient.getBlockNumber();
  const lastBlockStr = await kv.get<string>('meta:lastBlock');
  const savedFrom = lastBlockStr ? BigInt(lastBlockStr) + 1n : DEFAULT_FROM_BLOCK;

  // Respect the per-call block cap so we never hit RPC timeouts on cold caches.
  const toBlock = latest < savedFrom + MAX_BLOCKS_PER_INGEST
    ? latest
    : savedFrom + MAX_BLOCKS_PER_INGEST - 1n;

  if (savedFrom > latest) {
    return { fromBlock: savedFrom, toBlock: latest, processed: 0 };
  }

  const [addLogs, removeLogs, swapLogs] = await Promise.all([
    publicClient.getLogs({ address: POOL_ADDRESS, event: LIQUIDITY_ADDED, fromBlock: savedFrom, toBlock }),
    publicClient.getLogs({ address: POOL_ADDRESS, event: LIQUIDITY_REMOVED, fromBlock: savedFrom, toBlock }),
    publicClient.getLogs({ address: POOL_ADDRESS, event: SWAP, fromBlock: savedFrom, toBlock }),
  ]);

  // Merge into one stream sorted by (blockNumber, logIndex)
  type Evt = { kind: 'add' | 'remove' | 'swap'; log: Log & { args: any } };
  const events: Evt[] = [
    ...addLogs.map((l) => ({ kind: 'add' as const, log: l as any })),
    ...removeLogs.map((l) => ({ kind: 'remove' as const, log: l as any })),
    ...swapLogs.map((l) => ({ kind: 'swap' as const, log: l as any })),
  ];
  events.sort((a, b) => {
    const bn = (a.log.blockNumber ?? 0n) - (b.log.blockNumber ?? 0n);
    if (bn !== 0n) return bn > 0n ? 1 : -1;
    return (a.log.logIndex ?? 0) - (b.log.logIndex ?? 0);
  });

  // Load affected users once, mutate in memory, persist at the end.
  const touched = new Map<string, UserState>();
  const load = async (addr: string): Promise<UserState> => {
    const k = addr.toLowerCase();
    if (!touched.has(k)) touched.set(k, await loadUser(kv, k));
    return touched.get(k)!;
  };
  const put = (addr: string, s: UserState) => touched.set(addr.toLowerCase(), s);

  for (const { kind, log } of events) {
    const user = log.args.user as string;
    const ts = Number(log.args.timestamp ?? Math.floor(Date.now() / 1000));

    let state = await load(user);
    state = accrue(state, ts);

    if (kind === 'add') {
      const minted = BigInt(log.args.sharesMinted);
      const prev = BigInt(state.shares);
      if (prev === 0n) state.firstAddAt = ts;
      state.shares = (prev + minted).toString();
    } else if (kind === 'remove') {
      const burn = BigInt(log.args.sharesBurned);
      const prev = BigInt(state.shares);
      const next = prev > burn ? prev - burn : 0n;
      state.shares = next.toString();
      if (next === 0n) state.firstAddAt = 0;
    } else if (kind === 'swap') {
      const usdcIn = Boolean(log.args.usdcIn);
      const usdcRaw: bigint = usdcIn ? (log.args.amountIn as bigint) : (log.args.amountOut as bigint);
      const usdcVolume = Number(formatUnits(usdcRaw, USDC_DECIMALS));
      if (isFinite(usdcVolume) && usdcVolume > 0) state.points += usdcVolume;
    }
    put(user, state);
  }

  // Persist
  for (const [k, s] of touched) await saveUser(kv, k, s);
  await kv.set('meta:lastBlock', toBlock.toString());

  return { fromBlock: savedFrom, toBlock, processed: events.length };
}

export async function getUser(addr: string) {
  await ingest();
  const kv = getKV();
  const k = addr.toLowerCase();
  const raw = (await kv.get<UserState>(`user:${k}`)) ?? newState();
  const u = accrue(raw);

  // Build rank by scanning all users (fine for testnet scale)
  const members = await kv.smembers('users');
  const allStates = await kv.mget<UserState>(members.map((m) => `user:${m}`));
  const scored = members
    .map((m, i) => ({ a: m, p: (allStates[i] ? accrue(allStates[i]!).points : 0) }))
    .sort((x, y) => y.p - x.p);
  const rankIdx = scored.findIndex((r) => r.a === k);

  const now = Math.floor(Date.now() / 1000);
  const daysSinceFirstAdd = u.firstAddAt > 0 ? (now - u.firstAddAt) / 86400 : 0;
  return {
    address: k,
    shares: u.shares,
    points: Math.floor(u.points),
    totalDaysActive: Math.round(u.totalDaysActive * 100) / 100,
    daysSinceFirstAdd: Math.round(daysSinceFirstAdd * 100) / 100,
    rank: rankIdx >= 0 ? rankIdx + 1 : null,
  };
}

export async function getLeaderboard(limit = 20) {
  await ingest();
  const kv = getKV();
  const members = await kv.smembers('users');
  const states = await kv.mget<UserState>(members.map((m) => `user:${m}`));
  const rows = members
    .map((m, i) => {
      const s = states[i] ? accrue(states[i]!) : null;
      return s ? { address: m, points: Math.floor(s.points), shares: s.shares, daysActive: Math.round(s.totalDaysActive * 100) / 100 } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => b.points - a.points);
  return rows.slice(0, limit);
}

export async function getStats(): Promise<{ tvl: string; ratio: string; apr: string; volume24h: string }> {
  if (POOL_ADDRESS === ZERO_ADDRESS) {
    return { tvl: '0', ratio: '1 USDC = 0.9500 EURC', apr: '0', volume24h: '0' };
  }
  try {
    const [usdcRaw, eurcRaw] = (await (publicClient as any).readContract({
      address: POOL_ADDRESS,
      abi: [{ inputs: [], name: 'getReserves', outputs: [{ type: 'uint256' }, { type: 'uint256' }], stateMutability: 'view', type: 'function' }],
      functionName: 'getReserves',
    })) as [bigint, bigint];
    const usdcNum = Number(formatUnits(usdcRaw, 18));
    const eurcNum = Number(formatUnits(eurcRaw, 6));
    if (usdcNum === 0 && eurcNum === 0) {
      return { tvl: '0', ratio: '1 USDC = 0.9500 EURC', apr: '0', volume24h: '0' };
    }
    const tvl = usdcNum + eurcNum * 1.05;
    const ratio = usdcNum > 0 && eurcNum > 0 ? eurcNum / usdcNum : 0.95;
    return {
      tvl: tvl.toLocaleString('en-US', { maximumFractionDigits: 2 }),
      ratio: `1 USDC = ${ratio.toFixed(4)} EURC`,
      apr: '0',
      volume24h: '0',
    };
  } catch {
    return { tvl: '0', ratio: '1 USDC = 0.9500 EURC', apr: '0', volume24h: '0' };
  }
}
