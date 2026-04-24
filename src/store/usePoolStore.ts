import { create } from 'zustand';

interface PoolStats {
  tvl: string;
  apr: string;
  volume24h: string;
  ratio: string;
}

export interface Activity {
  type: 'swap' | 'add' | 'remove' | 'liquidity';
  desc?: string;
  time?: string;
  amount?: string;
  timestamp: number;
  txHash?: string;
}

interface PoolState {
  stats: PoolStats;
  recentActivity: Activity[];
  setStats: (stats: PoolStats) => void;
  addActivity: (activity: Activity) => void;
}

export const usePoolStore = create<PoolState>((set) => ({
  stats: {
    tvl: '0',
    apr: '0',
    volume24h: '0',
    ratio: '1 USDC = 0.9500 EURC',
  },
  recentActivity: [],
  setStats: (stats) => set({ stats }),
  addActivity: (activity) =>
    set((state) => ({
      recentActivity: [activity, ...state.recentActivity].slice(0, 10),
    })),
}));
