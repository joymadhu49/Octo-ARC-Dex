/**
 * Arc Testnet viem client — shared by all serverless API handlers and the dev server.
 * Pure JS config so it works in Vercel's runtime too (no Vite aliases).
 */
import { createPublicClient, defineChain, http } from 'viem';

const customRpc =
  (process.env.ARC_RPC_URL || process.env.VITE_ARC_RPC_URL || '').trim() || undefined;

export const arcTestnet = defineChain({
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: { decimals: 18, name: 'USD Coin', symbol: 'USDC' },
  rpcUrls: {
    default: {
      http: [
        'https://5042002.rpc.thirdweb.com',
        'https://rpc.testnet.arc.network/',
      ],
    },
    public: {
      http: [
        'https://5042002.rpc.thirdweb.com',
        'https://rpc.testnet.arc.network/',
      ],
    },
  },
  blockExplorers: { default: { name: 'ArcScan', url: 'https://testnet.arcscan.app/' } },
  testnet: true,
});

export const publicClient = createPublicClient({
  chain: arcTestnet,
  transport: http(customRpc, { timeout: 15000, retryCount: 3, retryDelay: 1500 }),
});

export const POOL_ADDRESS = (
  process.env.VITE_POOL_ADDRESS ||
  process.env.POOL_ADDRESS ||
  '0x0000000000000000000000000000000000000000'
).trim() as `0x${string}`;

export const EURC_ADDRESS = (
  process.env.VITE_EURC_ADDRESS ||
  '0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a'
).trim() as `0x${string}`;

export const ERC20_BALANCE_ABI = [
  {
    inputs: [{ name: 'owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: 'balance', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

export const POOL_ABI = [
  {
    inputs: [],
    name: 'getReserves',
    outputs: [{ type: 'uint256' }, { type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

// Arc decimals: USDC native = 18, EURC ERC-20 = 6
export const USDC_DECIMALS = 18;
export const EURC_DECIMALS = 6;

export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
