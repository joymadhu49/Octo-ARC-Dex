import { useEffect, useState } from 'react';
import { useAccount } from 'wagmi';
import { WalletAvatar, fmt, shortAddr, seedFromAddr } from './shared';

interface LbRow {
  address: string;
  points: number;
  shares: string;
  daysActive: number;
}
interface MyPoints {
  address: string;
  shares: string;
  points: number;
  totalDaysActive: number;
  daysSinceFirstAdd: number;
  rank: number | null;
}

interface Props {
  /** Legacy modal props — kept so App.tsx still works. When provided, renders as a modal page overlay. */
  open?: boolean;
  onClose?: () => void;
}

export const Leaderboard = ({ open, onClose }: Props) => {
  // Hooks MUST run unconditionally every render. Visibility check happens after.
  const { address } = useAccount();
  const [rows, setRows] = useState<LbRow[]>([]);
  const [me, setMe] = useState<MyPoints | null>(null);
  const [period, setPeriod] = useState<'weekly' | 'all'>('weekly');
  const [loading, setLoading] = useState(false);

  const isModal = typeof open === 'boolean';
  const isHidden = isModal && !open;

  useEffect(() => {
    if (isHidden) return;
    let alive = true;
    const fetchAll = async () => {
      setLoading(true);
      try {
        const [lbRes, meRes] = await Promise.all([
          fetch('/api/leaderboard').then((r) => r.json()),
          address ? fetch(`/api/points/${address}`).then((r) => r.json()) : Promise.resolve(null),
        ]);
        if (alive) {
          setRows(Array.isArray(lbRes) ? lbRes : []);
          setMe(meRes);
        }
      } catch (e) {
        console.error('leaderboard fetch failed', e);
      } finally {
        if (alive) setLoading(false);
      }
    };
    fetchAll();
    const id = setInterval(fetchAll, 5 * 60_000); // 5 min
    return () => { alive = false; clearInterval(id); };
  }, [address, isHidden]);

  if (isHidden) return null;

  const isMe = (a: string) => address && a.toLowerCase() === address.toLowerCase();

  const totalPoints = rows.reduce((acc, r) => acc + r.points, 0);
  const participants = rows.length;

  const body = (
    <div className="page page-enter">
      <div className="page-header">
        <div>
          <p className="page-eyebrow">→ Season 01 · Daily LP points</p>
          <h1 className="page-title">The <em>leaderboard.</em></h1>
          <p className="page-sub">Points accrue every day you hold liquidity in the pool. Withdraw and your streak stops — add back in and it resumes. Treasury-funded, zero-fee swaps.</p>
        </div>
        <div className="tab-toggle">
          <button className={period === 'weekly' ? 'active' : ''} onClick={() => setPeriod('weekly')}>Weekly</button>
          <button className={period === 'all' ? 'active' : ''} onClick={() => setPeriod('all')}>All-time</button>
        </div>
      </div>

      {/* Your points hero — always visible, connected or not */}
      <div className="points-hero" style={{ marginBottom: 24 }}>
        <div className="points-hero-cell">
          <div className="points-hero-label">Your points</div>
          <div className="points-hero-value">
            {me ? <>{fmt(me.points, 0)}</> : <em>—</em>}
          </div>
          <div className="points-hero-sub">
            {!address ? 'Connect wallet to see your points' :
             me && me.rank ? `Rank #${me.rank} · ${me.totalDaysActive}d active · ${me.daysSinceFirstAdd}d since first add` :
             'Add liquidity to start earning'}
          </div>
        </div>
        <div className="points-hero-cell" style={{ background: 'var(--ink)', color: 'var(--paper)' }}>
          <div className="points-hero-label" style={{ color: 'var(--muted-3)' }}>Earn points by…</div>
          <div style={{ fontFamily: 'Instrument Serif, serif', fontSize: 22, lineHeight: 1.3, color: 'var(--paper)' }}>
            <span style={{ color: '#ff7b4d' }}>Swap</span> → <span className="mono" style={{ fontSize: 14 }}>+1 pt / USDC</span><br />
            <span style={{ color: '#ff7b4d' }}>LP</span> → <span className="mono" style={{ fontSize: 14 }}>+10 pt / day / 1k shares</span>
          </div>
          <div className="points-hero-sub" style={{ color: 'var(--muted-3)' }}>Both accrue simultaneously · treasury-funded</div>
        </div>
      </div>

      <div className="summary-banner">
        <div className="summary-stat">
          <div className="summary-stat-label">Points in circulation</div>
          <div className="summary-stat-value">{fmt(totalPoints, 0)}</div>
          <div className="summary-stat-sub">Across all LPs</div>
        </div>
        <div className="summary-stat">
          <div className="summary-stat-label">Participants</div>
          <div className="summary-stat-value">{fmt(participants, 0)}</div>
          <div className="summary-stat-sub">Active LPs</div>
        </div>
        <div className="summary-stat">
          <div className="summary-stat-label">Rewards policy</div>
          <div className="summary-stat-value">Treasury</div>
          <div className="summary-stat-sub">Platform covers fees</div>
        </div>
      </div>

      <div className="card">
        <div className="section-head">
          <span className="section-head-title">Top earners</span>
          <span style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace' }}>
            {loading ? 'Refreshing…' : 'Snapshot · just now'}
          </span>
        </div>

        {loading && rows.length === 0 ? (
          <div style={{ padding: '48px 18px', textAlign: 'center', color: 'var(--muted)', fontSize: 13, fontFamily: 'JetBrains Mono, monospace' }}>
            Loading leaderboard…
          </div>
        ) : rows.length === 0 ? (
          <div style={{ padding: '48px 18px', textAlign: 'center', color: 'var(--muted)', fontSize: 13, fontFamily: 'JetBrains Mono, monospace' }}>
            No LPs yet. Be the first to add liquidity — you'll claim rank #1.
          </div>
        ) : (
          <table className="leaderboard-table">
            <thead>
              <tr>
                <th style={{ paddingLeft: 20 }}>Rank</th>
                <th>Wallet</th>
                <th className="num">Days active</th>
                <th className="num">Shares</th>
                <th className="num" style={{ paddingRight: 20 }}>Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const rank = i + 1;
                return (
                  <tr key={r.address} className={rank <= 3 ? `top-${rank}` : ''} style={isMe(r.address) ? { background: 'var(--accent-soft)' } : undefined}>
                    <td style={{ paddingLeft: 20 }}>
                      <div className="rank-cell">
                        {rank <= 3 ? (
                          <span className={`rank-medal ${['gold', 'silver', 'bronze'][rank - 1]}`}>{rank}</span>
                        ) : (
                          <span className="rank-number">{String(rank).padStart(2, '0')}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="wallet-cell">
                        <WalletAvatar seed={seedFromAddr(r.address)} size={22} />
                        <span>{shortAddr(r.address)}</span>
                        {rank === 1 && <span className="pill accent">OG</span>}
                        {isMe(r.address) && <span className="pill ink">YOU</span>}
                      </div>
                    </td>
                    <td className="num">{r.daysActive.toFixed(2)}</td>
                    <td className="num" style={{ color: 'var(--muted)' }}>{r.shares === '0' ? '0' : r.shares.slice(0, 8) + '…'}</td>
                    <td className="num" style={{ paddingRight: 20, fontWeight: 600 }}>{fmt(r.points, 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Sticky your-rank footer */}
        {me && (
          <div className="your-rank-footer">
            <div style={{ display: 'grid', gridTemplateColumns: '80px 1fr 1fr 1fr 1fr', alignItems: 'center', padding: '18px 20px', fontFamily: 'JetBrains Mono, monospace', fontSize: 13 }}>
              <div>
                <div style={{ fontSize: 9, color: 'var(--muted-3)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>Your rank</div>
                <div style={{ fontWeight: 500, color: '#ff7b4d' }}>{me.rank ? `#${me.rank}` : '—'}</div>
              </div>
              <div>
                <div style={{ fontSize: 9, color: 'var(--muted-3)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>Wallet</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {address && <WalletAvatar seed={seedFromAddr(address)} size={18} />}
                  <span>{shortAddr(me.address)}</span>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 9, color: 'var(--muted-3)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>Days active</div>
                <div>{me.totalDaysActive.toFixed(2)}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 9, color: 'var(--muted-3)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>Streak</div>
                <div>{me.daysSinceFirstAdd.toFixed(2)}d</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 9, color: 'var(--muted-3)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>Points</div>
                <div style={{ fontWeight: 600 }}>{fmt(me.points, 0)}</div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div style={{ marginTop: 16, fontSize: 11, color: 'var(--muted-2)', textAlign: 'center', fontFamily: 'JetBrains Mono, monospace' }}>
        Points = share-units × days held · Withdraw → streak stops · Zero-fee swaps (treasury-funded)
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="card" style={{ width: '90%', maxWidth: 1100, maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
          {body}
        </div>
      </div>
    );
  }
  return body;
};
