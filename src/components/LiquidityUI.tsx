import { useState, useEffect } from 'react';
import { Plus, Minus, ArrowRight, ExternalLink } from 'lucide-react';
import { useWallet } from '../hooks/useWallet';
import { usePool } from '../hooks/usePool';
import { usePoolStore } from '../store/usePoolStore';
import { TokenMark, fmt } from './shared';
import { TOKENS } from '../utils/arcConfig';

export const LiquidityUI = () => {
  const { isConnected, balances, refetchBalances, isWrongNetwork, handleSwitchNetwork } = useWallet();
  const { stats, recentActivity } = usePoolStore();
  const { addLiquidity, removeLiquidity, getMyShares, getReserves, getTotalShares, loading, error, status, txHash, isDeployed } = usePool();

  const [tab, setTab] = useState<'add' | 'remove'>('add');
  const [usdc, setUsdc] = useState('');
  const [eurc, setEurc] = useState('');
  const [sharesInput, setSharesInput] = useState('');
  const [myShares, setMyShares] = useState<bigint>(0n);
  const [totalShares, setTotalShares] = useState<bigint>(0n);
  const [reserves, setReserves] = useState<[bigint, bigint]>([0n, 0n]);
  const [successTx, setSuccessTx] = useState<string | null>(null);

  // Refresh on-chain data
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const [s, r, t] = await Promise.all([getMyShares(), getReserves(), getTotalShares()]);
      if (alive) { setMyShares(s); setReserves(r); setTotalShares(t); }
    };
    tick();
    const id = setInterval(tick, 2 * 60_000); // 2 min
    return () => { alive = false; clearInterval(id); };
  }, [isConnected, successTx, isDeployed]);

  // Pool stats — per-token decimals
  const USDC_SCALE = 10 ** TOKENS.USDC.decimals;
  const EURC_SCALE = 10 ** TOKENS.EURC.decimals;
  const usdcReserveFmt = Number(reserves[0]) / USDC_SCALE;
  const eurcReserveFmt = Number(reserves[1]) / EURC_SCALE;

  // eurc per 1 usdc — uses human-scaled numbers, not raw bigints
  // Fixed-rate pool — contract enforces 1 USDC = 0.95 EURC.
  const poolRatio = 0.95;

  const onUsdcChange = (v: string) => {
    setUsdc(v);
    if (v && !isNaN(Number(v)) && Number(v) > 0) {
      setEurc((Number(v) * poolRatio).toFixed(4));
    } else {
      setEurc('');
    }
  };
  const onEurcChange = (v: string) => {
    setEurc(v);
    if (v && !isNaN(Number(v)) && Number(v) > 0) {
      setUsdc((Number(v) / poolRatio).toFixed(4));
    } else {
      setUsdc('');
    }
  };

  const handleAction = async () => {
    if (!isDeployed) return;
    if (tab === 'add') {
      const h = await addLiquidity(usdc, eurc);
      if (h) {
        setUsdc(''); setEurc('');
        refetchBalances();
        setSuccessTx(h as string);
      }
    } else {
      const h = await removeLiquidity(sharesInput);
      if (h) {
        setSharesInput('');
        refetchBalances();
        setSuccessTx(h as string);
      }
    }
  };

  const tvl = usdcReserveFmt + eurcReserveFmt * 1.05;
  // LP share %: user's shares / totalShares (both uint256; use Number only after ratio)
  const mySharePct = totalShares > 0n
    ? (Number((myShares * 10000n) / totalShares) / 100)
    : 0;
  // Pretty "my shares" — divide by 1e18 since shares are minted as sqrt(18-dec USDC * 6-dec EURC)-ish.
  // Just truncate for display.
  const myShareUnitsDisplay = myShares > 0n
    ? (Number(myShares) / 1e18).toLocaleString('en-US', { maximumFractionDigits: 4 })
    : '0';

  // For non-empty pools, the contract burns the excess of whichever side is over-supplied.
  // Fixed-rate pool: any LP must match 1 USDC = 0.95 EURC. Contract refunds
  // excess USDC anyway, but block obvious mismatches client-side for clarity.
  const poolHasReserves = usdcReserveFmt > 0 || eurcReserveFmt > 0;
  const userRatio = (Number(usdc) > 0 && Number(eurc) > 0) ? (Number(eurc) / Number(usdc)) : 0;
  const ratioDriftPct = userRatio > 0
    ? Math.abs(userRatio - poolRatio) / poolRatio * 100
    : 0;
  const ratioMismatch = userRatio > 0 && ratioDriftPct > 1;

  const usdcInsufficient = Number(usdc) > Number(balances.USDC);
  const eurcInsufficient = Number(eurc) > Number(balances.EURC);
  const balanceInsufficient = tab === 'add' && (usdcInsufficient || eurcInsufficient);

  const canProcess = isConnected && isDeployed && !loading &&
    (tab === 'add'
      ? (!!usdc && !!eurc && !ratioMismatch && !balanceInsufficient)
      : (!!sharesInput && myShares > 0n));

  const activityRows = recentActivity.slice(0, 10);

  return (
    <div className="page page-enter">
      <div className="page-header">
        <div>
          <p className="page-eyebrow">→ Liquidity</p>
          <h1 className="page-title">Provide <em>liquidity.</em></h1>
          <p className="page-sub">Deposit USDC and EURC into the pool. Earn daily points while your liquidity stays in — removed positions stop accruing.</p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <span className="pill green"><span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} />Pool live</span>
          <span className="pill">0% swap fee</span>
        </div>
      </div>

      <div className="liq-grid">
        {/* LEFT */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="section-head">
              <span className="section-head-title">Manage position</span>
              <div className="tab-toggle">
                <button className={tab === 'add' ? 'active' : ''} onClick={() => setTab('add')}>Add</button>
                <button className={tab === 'remove' ? 'active' : ''} onClick={() => setTab('remove')}>Remove</button>
              </div>
            </div>

            {tab === 'add' ? (
              <>
                <div className="token-input">
                  <div className="token-input-header">
                    <span className="token-input-label">Deposit</span>
                    <span className="token-input-balance">Balance <b>{balances.USDC}</b></span>
                  </div>
                  <div className="token-input-body">
                    <div className="token-pill"><TokenMark token="USDC" size={24} /><span>USDC</span></div>
                    <input type="number" className="token-amount" value={usdc} onChange={(e) => onUsdcChange(e.target.value)} placeholder="0.00" />
                  </div>
                </div>

                <div className="swap-arrow-wrap">
                  <div style={{ position: 'absolute', width: 30, height: 30, borderRadius: 8, background: 'var(--paper)', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)' }}>
                    <Plus size={14} />
                  </div>
                </div>

                <div className="token-input">
                  <div className="token-input-header">
                    <span className="token-input-label">Deposit</span>
                    <span className="token-input-balance">Balance <b>{balances.EURC}</b></span>
                  </div>
                  <div className="token-input-body">
                    <div className="token-pill"><TokenMark token="EURC" size={24} /><span>EURC</span></div>
                    <input type="number" className="token-amount" value={eurc} onChange={(e) => onEurcChange(e.target.value)} placeholder="0.00" />
                  </div>
                </div>

                <div className="detail-row">
                  <span className="label">Your pool share</span>
                  <span className="value">{mySharePct.toFixed(4)}%</span>
                </div>
                <div className="detail-row">
                  <span className="label">LP rewards</span>
                  <span className="value" style={{ color: 'var(--accent)' }}>Daily points while held</span>
                </div>
              </>
            ) : (
              <>
                <div className="token-input">
                  <div className="token-input-header">
                    <span className="token-input-label">Shares to burn</span>
                    <span className="token-input-balance">You own <b>{myShareUnitsDisplay}</b></span>
                  </div>
                  <div className="token-input-body">
                    <div className="token-pill"><Minus size={14} /><span>Shares</span></div>
                    <input
                      type="text"
                      className="token-amount"
                      value={sharesInput}
                      onChange={(e) => setSharesInput(e.target.value.replace(/[^0-9]/g, ''))}
                      placeholder="0"
                    />
                  </div>
                  <div className="quick-amounts">
                    {[25, 50, 75, 100].map((p) => (
                      <button
                        key={p}
                        className="quick-amount"
                        onClick={() => setSharesInput(((myShares * BigInt(p)) / 100n).toString())}
                      >
                        {p === 100 ? 'MAX' : p + '%'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="detail-row">
                  <span className="label">Redeem</span>
                  <span className="value">proportional USDC + EURC</span>
                </div>
              </>
            )}

            <div style={{ padding: 16, borderTop: '1px solid var(--line)' }}>
              {isConnected && isWrongNetwork ? (
                <button className="btn-primary accent" onClick={handleSwitchNetwork}>
                  Switch to Arc Testnet <ArrowRight size={14} />
                </button>
              ) : (
                <button className="btn-primary" disabled={!canProcess} onClick={handleAction}>
                  {loading && <div className="spinner" />}
                  {!isConnected ? 'Connect wallet' :
                    !isDeployed ? 'Pool not deployed' :
                    loading ? (status || 'Processing…') :
                    tab === 'add' && balanceInsufficient ? `Insufficient ${usdcInsufficient ? 'USDC' : 'EURC'} balance` :
                    tab === 'add' && ratioMismatch ? `Match pool ratio (off by ${ratioDriftPct.toFixed(1)}%)` :
                    tab === 'add' ? <>Supply liquidity <ArrowRight size={14} /></> : <>Remove liquidity <ArrowRight size={14} /></>}
                </button>
              )}
              {tab === 'add' && poolHasReserves && (
                <p style={{ marginTop: 10, fontSize: 11, color: 'var(--muted-2)', fontFamily: 'JetBrains Mono, monospace' }}>
                  Pool ratio: 1 USDC = {poolRatio.toFixed(4)} EURC. Inputs auto-match — change one and the other follows.
                </p>
              )}
              {error && <p style={{ marginTop: 12, color: 'var(--red)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}>{error}</p>}
              {(successTx || txHash) && (
                <p style={{ marginTop: 12, color: 'var(--green)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}>
                  ✓ <a href={`https://testnet.arcscan.app/tx/${successTx || txHash}`} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>View on ArcScan ↗</a>
                </p>
              )}
            </div>
          </div>

          <div className="card">
            <div className="section-head">
              <span className="section-head-title">Live network activity</span>
              <div className="pill green"><span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' }} />Live</div>
            </div>
            <div>
              {activityRows.length === 0 ? (
                <div style={{ padding: '24px 18px', fontSize: 12, color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace' }}>
                  Waiting for first on-chain event…
                </div>
              ) : (
                activityRows.map((a: any, i: number) => (
                  <div key={i} className="activity-row">
                    <span className={`activity-type ${a.type || 'swap'}`}>{a.type || 'swap'}</span>
                    <span className="activity-desc">{a.desc || `${a.direction || 'Swap'}`}</span>
                    <span className="activity-time">{a.time || 'now'}</span>
                    {a.txHash ? (
                      <a className="activity-hash" href={`https://testnet.arcscan.app/tx/${a.txHash}`} target="_blank" rel="noreferrer">
                        {a.txHash.slice(0, 6)}…{a.txHash.slice(-4)} <ExternalLink size={10} />
                      </a>
                    ) : <span />}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* RIGHT */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <div className="section-head">
              <span className="section-head-title">Pool statistics</span>
              <span style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace' }}>USDC / EURC · Arc</span>
            </div>
            <div className="stats-2x2">
              <div className="stat-chip">
                <div className="stat-label">TVL</div>
                <div className="stat-value">${fmt(tvl)}</div>
                <div className="stat-delta" style={{ color: 'var(--muted-2)' }}>Total value locked</div>
              </div>
              <div className="stat-chip">
                <div className="stat-label">Swap fee</div>
                <div className="stat-value" style={{ color: 'var(--green)' }}>0%</div>
                <div className="stat-delta" style={{ color: 'var(--muted-2)' }}>Treasury-covered</div>
              </div>
              <div className="stat-chip">
                <div className="stat-label">Ratio</div>
                <div className="stat-value">{poolRatio.toFixed(4)} EURC</div>
                <div className="stat-delta" style={{ color: 'var(--muted-2)' }}>USDC → EURC</div>
              </div>
              <div className="stat-chip">
                <div className="stat-label">Pool shares</div>
                <div className="stat-value">{totalShares > 0n ? fmt(Number(totalShares) / 1e18, 2) : '0'}</div>
                <div className="stat-delta" style={{ color: 'var(--muted-2)' }}>Total outstanding</div>
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: 18 }}>
            <h3 className="card-title">My liquidity</h3>
            <p className="card-sub">Current on-chain position</p>
            <div style={{ marginTop: 12 }}>
              <div className="kv-row">
                <span className="k">Pool share</span>
                <span className="v">{mySharePct.toFixed(4)}%</span>
              </div>
              <div className="kv-row">
                <span className="k">My shares</span>
                <span className="v">{myShareUnitsDisplay}</span>
              </div>
              <div className="kv-row">
                <span className="k">Est. value</span>
                <span className="v">${fmt(tvl * (mySharePct / 100))}</span>
              </div>
              <div className="kv-row">
                <span className="k">Rewards</span>
                <span className="v green">Daily points</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
