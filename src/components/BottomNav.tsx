import { Home, Droplets, ArrowDownUp, Wallet, Trophy } from 'lucide-react';

interface BottomNavProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const BottomNav = ({ activeTab, setActiveTab }: BottomNavProps) => {
  const items: { id: string; label: string; Icon: any; center?: boolean }[] = [
    { id: 'Home', label: 'Home', Icon: Home },
    { id: 'Liquidity', label: 'Pools', Icon: Droplets },
    { id: 'Swap', label: 'Swap', Icon: ArrowDownUp, center: true },
    { id: 'Portfolio', label: 'Assets', Icon: Wallet },
    { id: 'Leaderboard', label: 'Ranks', Icon: Trophy },
  ];

  return (
    <div className="bottom-nav" style={{ width: 380, height: 50, gap: 7 }}>
      {items.map(({ id, label, Icon, center }) => (
        <button
          key={id}
          className={`bnav-btn ${center ? 'center' : ''} ${activeTab === id ? 'active' : ''}`}
          onClick={() => setActiveTab(id)}
        >
          <Icon size={center ? 20 : 16} />
          {!center && <span>{label}</span>}
        </button>
      ))}
    </div>
  );
};
