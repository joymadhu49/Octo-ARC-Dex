import { useState } from 'react';
import { Navbar } from './components/Navbar';
import { SwapCard } from './components/SwapCard';
import { LiquidityUI } from './components/LiquidityUI';
import { Leaderboard } from './components/Leaderboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { useRealtime } from './hooks/useRealtime';

type Tab = 'Swap' | 'Liquidity' | 'Leaderboard';

export default function App() {
  useRealtime();
  const [activeTab, setActiveTab] = useState<Tab>('Swap');

  return (
    <div className="app-bg">
      <Navbar active={activeTab} onNav={(t) => setActiveTab(t as Tab)} />
      <ErrorBoundary key={activeTab}>
        {activeTab === 'Swap' && <SwapCard />}
        {activeTab === 'Liquidity' && <LiquidityUI />}
        {activeTab === 'Leaderboard' && <Leaderboard />}
      </ErrorBoundary>
    </div>
  );
}
