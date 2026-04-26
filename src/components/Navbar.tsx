import { useState } from 'react';
import { useAccount, useConnect, useDisconnect } from 'wagmi';
import { Wallet, Menu as MenuIcon, X, AlertTriangle } from 'lucide-react';
import { OctoArcLogo, shortAddr } from './shared';
import { useWallet } from '../hooks/useWallet';

interface NavbarProps {
  active: string;
  onNav: (tab: string) => void;
}

const NAV = [
  { id: 'Swap', label: 'Swap' },
  { id: 'Liquidity', label: 'Liquidity' },
  { id: 'Leaderboard', label: 'Leaderboard' },
];

export const Navbar = ({ active, onNav }: NavbarProps) => {
  const { address, isConnected } = useAccount();
  const { connectors, connect, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { isWrongNetwork, handleSwitchNetwork } = useWallet();
  const [picker, setPicker] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);

  const handleConnect = () => {
    if (isConnected) disconnect();
    else setPicker(true);
  };

  // De-duplicate connectors by id/name (some wallets register both `injected` and a named shim)
  const seen = new Set<string>();
  const uniqConnectors = connectors.filter((c: any) => {
    const k = (c.id || c.name || '').toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  return (
    <>
      <nav className="navbar">
        <div className="nav-left">
          <div className="nav-brand">
            <OctoArcLogo size={24} />
            <span>OctoArc</span>
            <span className="pill">β 02</span>
          </div>
          <div className="nav-links">
            {NAV.map((l) => (
              <button
                key={l.id}
                className={`nav-link ${active === l.id ? 'active' : ''}`}
                onClick={() => onNav(l.id)}
              >
                {l.label}
              </button>
            ))}
            <button className="nav-link" onClick={() => window.open('https://docs.arc.network', '_blank')}>
              Docs ↗
            </button>
          </div>
        </div>

        <div className="nav-right">
          {isConnected && isWrongNetwork ? (
            <button
              type="button"
              className="chain-pill chain-pill-warn"
              onClick={handleSwitchNetwork}
              title="Click to switch (or add) Arc Testnet to your wallet"
            >
              <AlertTriangle size={12} />
              Switch to Arc
            </button>
          ) : (
            <button
              type="button"
              className="chain-pill hide-on-mobile"
              onClick={handleSwitchNetwork}
              title="Add Arc Testnet to your wallet"
            >
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#ff4f1a' }} />
              Arc Testnet
            </button>
          )}
          <button className={`connect-btn ${isConnected ? 'connected' : ''}`} onClick={handleConnect}>
            {isConnected ? (
              <>
                <span className="wallet-dot" />
                <span className="mono">{shortAddr(address)}</span>
              </>
            ) : (
              <>
                <Wallet size={14} />
                <span className="hide-on-mobile">Connect</span>
              </>
            )}
          </button>
          <button className="icon-btn show-on-mobile" onClick={() => setMobileMenu(true)} aria-label="Menu">
            <MenuIcon size={16} />
          </button>
        </div>
      </nav>

      {/* Wallet picker */}
      {picker && (
        <div className="modal-overlay" onClick={() => setPicker(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ width: 380 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <div>
                <p className="page-eyebrow" style={{ margin: 0 }}>Connect</p>
                <h3 style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 500, letterSpacing: '-0.01em' }}>Choose a wallet</h3>
              </div>
              <button className="icon-btn" onClick={() => setPicker(false)}>
                <X size={12} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {uniqConnectors.map((c) => (
                <button
                  key={c.uid}
                  className="wallet-choice"
                  onClick={() => {
                    connect({ connector: c });
                    setPicker(false);
                  }}
                >
                  <span className="wallet-choice-name">{c.name}</span>
                  <span className="wallet-choice-hint mono">
                    {c.id === 'walletConnect' ? 'QR · mobile' : c.id === 'coinbaseWallet' ? 'browser · mobile' : 'browser ext'}
                  </span>
                </button>
              ))}
            </div>
            {isPending && (
              <p style={{ marginTop: 14, fontSize: 12, color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                Awaiting wallet…
              </p>
            )}
            {error && (
              <p style={{ marginTop: 14, fontSize: 12, color: 'var(--red)', fontFamily: 'JetBrains Mono, monospace' }}>
                {error.message}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Mobile nav drawer */}
      {mobileMenu && (
        <div className="modal-overlay" onClick={() => setMobileMenu(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ width: 320 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ margin: 0, fontSize: 18, fontWeight: 500 }}>Menu</h3>
              <button className="icon-btn" onClick={() => setMobileMenu(false)}>
                <X size={12} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {NAV.map((l) => (
                <button
                  key={l.id}
                  className={`nav-link ${active === l.id ? 'active' : ''}`}
                  style={{ textAlign: 'left', padding: '12px 14px', fontSize: 15 }}
                  onClick={() => {
                    onNav(l.id);
                    setMobileMenu(false);
                  }}
                >
                  {l.label}
                </button>
              ))}
              <button
                className="nav-link"
                style={{ textAlign: 'left', padding: '12px 14px', fontSize: 15 }}
                onClick={() => window.open('https://docs.arc.network', '_blank')}
              >
                Docs ↗
              </button>
            </div>
            <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--line)' }}>
              <div className="chain-pill" style={{ width: '100%', justifyContent: 'center' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#ff4f1a' }} />
                Arc Testnet · 5042002
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
