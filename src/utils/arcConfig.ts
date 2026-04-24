import { defineChain } from 'viem';

// Arc Testnet - Official Chain ID: 5042002
// Explorer: https://testnet.arcscan.app
// Faucet: https://faucet.circle.com (select Arc Testnet, get free USDC)
// Gas token on Arc is USDC (not a native ETH-like token)

const env = (import.meta as any).env ?? {};

const customRpc: string | undefined = env.VITE_ARC_RPC_URL?.trim() || undefined;

const defaultRpcs = [
  'https://5042002.rpc.thirdweb.com',
  'https://rpc.testnet.arc.network/',
];

const rpcUrls = customRpc ? [customRpc, ...defaultRpcs] : defaultRpcs;

export const arcTestnet = defineChain({
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: {
    // Arc stores native USDC in 18-decimal wei form (standard EVM native-token layout),
    // even though USDC is nominally a 6-decimal token on other chains.
    decimals: 18,
    name: 'USD Coin',
    symbol: 'USDC',
  },
  rpcUrls: {
    default: { http: rpcUrls },
    public: { http: rpcUrls },
  },
  blockExplorers: {
    default: { name: 'ArcScan', url: 'https://testnet.arcscan.app/' },
  },
  testnet: true,
});

// Circle Token Addresses on Arc Testnet
// Verify latest addresses at: https://developers.circle.com
export const USDC_ADDRESS: `0x${string}` =
  (env.VITE_USDC_ADDRESS?.trim() as `0x${string}`) ||
  '0x3600000000000000000000000000000000000001';

export const EURC_ADDRESS: `0x${string}` =
  (env.VITE_EURC_ADDRESS?.trim() as `0x${string}`) ||
  '0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a';

export const TOKENS = {
  USDC: {
    address: USDC_ADDRESS,
    symbol: 'USDC',
    name: 'USD Coin',
    decimals: 18,
  },
  EURC: {
    address: EURC_ADDRESS,
    symbol: 'EURC',
    name: 'Euro Coin',
    decimals: 6,
  },
};
