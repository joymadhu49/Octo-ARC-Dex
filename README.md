# OctoArc DEX 🐙

Zero-fee USDC ↔ EURC swap and liquidity DEX on **Arc Testnet** with a daily-points leaderboard. Built entirely on Vercel — serverless API + static frontend + Upstash KV.

- **Pair:** USDC (native gas) ↔ EURC (ERC-20)
- **Swap fee:** 0%
- **Points:** Swap = +1 pt/USDC of volume · LP = +10 pts/day per 1k share-units
- **Pool contract:** `contracts/OctoArcPool.sol` (deployed via `npm run deploy`)

---

## Architecture

```
  Browser
  ├─ wagmi + viem  ─────── Arc Testnet RPC (read reserves, send txs)
  └─ polling fetch()  ─── Vercel serverless /api/*
                          ├─ api/stats          → on-chain reserves → TVL, ratio
                          ├─ api/leaderboard    → ingest() + top 20
                          └─ api/points/[addr]  → ingest() + single user
                                         │
                                         ▼
                           lib/pointsEngine (stateless)
                                         │
                                         ├─ reads new logs from RPC
                                         └─ persists in Upstash Redis
```

Every API call runs `ingest()`: pulls logs from `meta:lastBlock + 1` → `latest`, updates affected users in KV, saves the new lastBlock. Idempotent, safe to retry, stateless-friendly.

---

## Local development

```bash
npm install
cp .env.example .env           # fill values, see below
npm run dev                    # → http://localhost:3000
```

`server.ts` is a thin Express shim for local dev — it mounts the same `api/*` handlers Vercel runs, so dev mirrors prod. No sockets, no event watchers.

Without Upstash credentials, points live in an in-memory map (lost on restart). Fine for testing.

---

## Required env vars

| Key | Where | What |
|---|---|---|
| `VITE_USDC_ADDRESS` | both | `0x3600000000000000000000000000000000000001` |
| `VITE_EURC_ADDRESS` | both | `0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a` |
| `VITE_POOL_ADDRESS` | both | Deployed `OctoArcPool` (set after `npm run deploy`) |
| `POOL_ADDRESS` | server | Same pool address (backend mirror) |
| `VITE_ARC_RPC_URL` | both | `https://rpc.testnet.arc.network/` |
| `ARC_RPC_URL` | server | Same RPC |
| `VITE_WALLETCONNECT_PROJECT_ID` | frontend | From https://cloud.walletconnect.com |
| `UPSTASH_REDIS_REST_URL` | **server (prod)** | From https://console.upstash.com |
| `UPSTASH_REDIS_REST_TOKEN` | **server (prod)** | From Upstash |
| `POOL_FROM_BLOCK` | server (optional) | Block number the pool was deployed at — prevents scanning genesis→now on first ingest |
| `DEPLOYER_PRIVATE_KEY` | **local only** | Wallet that signs `npm run deploy`; never commit |

---

## Deploying to Vercel

### 1. Create an Upstash Redis database
1. Sign up at https://console.upstash.com (free).
2. Create a Redis database (any region close to your Vercel region).
3. Copy **UPSTASH_REDIS_REST_URL** and **UPSTASH_REDIS_REST_TOKEN** from the *REST API* panel.

### 2. Push the repo to GitHub
```bash
# Make sure .env is NOT tracked
git status                          # should not list .env
git init                            # if not yet a repo
git add .
git commit -m "OctoArc DEX"
git remote add origin git@github.com:<friend>/<repo>.git
git push -u origin main
```

### 3. Import into Vercel
1. https://vercel.com/new → select the GitHub repo.
2. Framework preset: **Other** (Vercel will auto-detect `vercel.json`).
3. Build command: `vite build` (already in vercel.json).
4. Output directory: `dist` (already in vercel.json).

### 4. Add env vars in Vercel → Settings → Environment Variables
Paste the same values as your `.env`, **except**:
- Do NOT add `DEPLOYER_PRIVATE_KEY` (that's a local-only tool).
- DO add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
- Optionally set `POOL_FROM_BLOCK` to the block your pool was deployed at — otherwise first `/api/leaderboard` hit will scan from block 0 (but we cap it at 5,000 blocks/call, so it'll catch up across a few requests).

### 5. Deploy
Push to `main` → Vercel auto-deploys. Visit the assigned URL.

---

## Deploying the contract (one-time)

```bash
# in .env, set DEPLOYER_PRIVATE_KEY to a wallet that holds USDC on Arc Testnet
npm run deploy
# copies the pool address — paste into .env and Vercel env vars:
#   VITE_POOL_ADDRESS=0x...
#   POOL_ADDRESS=0x...
# also set POOL_FROM_BLOCK to the block number printed so ingest doesn't scan genesis
```

---

## Project layout

```
api/                       Vercel serverless handlers (deployed automatically)
  stats.ts                 Pool reserves → TVL, ratio
  leaderboard.ts           Top 20 LPs
  points/[address].ts      Single user points + rank
  health.ts                Chain + KV readiness
lib/                       Shared backend code
  chain.ts                 viem client + pool ABI
  kv.ts                    Upstash Redis (or in-memory fallback)
  pointsEngine.ts          ingest() + accrual rules
contracts/OctoArcPool.sol  Single AMM (native USDC + ERC-20 EURC, zero-fee)
scripts/deploy.ts          One-shot viem-based deploy
server.ts                  Local dev Express shim → mounts api/* handlers
src/
  components/              SwapCard, LiquidityUI, Leaderboard, Navbar
  hooks/                   usePool, useWallet, useRealtime (polling)
  utils/arcConfig.ts       Chain constants
vercel.json                Build + function config
```

---

## Points rules

| Action | Reward |
|---|---|
| Swap USDC ↔ EURC | +1 point per 1 USDC of trade volume (credited when the Swap event lands) |
| Hold liquidity | +10 points/day per 1,000 share-units (accrues continuously while shares > 0, stops at 0) |

Both accrue to the same address. Leaderboard sorts by total points.

---

## Tradeoffs (Option B on Vercel, documented)

- **No live push.** We dropped Socket.io because Vercel serverless can't hold long-lived connections. Frontend polls `/api/stats` every 10s — so data appears with a small delay.
- **Per-call log ingest.** Each `/api/leaderboard` or `/api/points/:addr` call fetches any new logs since the last seen block and updates KV. First hit after a quiet period does the work, subsequent hits are fast.
- **Block cap per call.** Ingest is capped at 5,000 blocks/call to avoid RPC timeouts. On a cold start the first few calls might not yet include the very latest events; keep refreshing.
- **No persistent activity feed.** The Live Network Activity panel now shows only actions taken in the current browser session.

If you ever want live updates + continuous event watching, move the backend to Railway/Render (Option A) and restore Socket.io.
