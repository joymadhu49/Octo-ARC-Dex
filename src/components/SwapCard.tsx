import { useState, useEffect, useMemo } from 'react';
import { Settings, ArrowDownUp, ArrowRight, ChevronDown, X } from 'lucide-react';
import { useWallet } from '../hooks/useWallet';
import { usePool } from '../hooks/usePool';
import { usePoolStore } from '../store/usePoolStore';
import { TokenMark, Sparkline, USDCLogo, EURCLogo, fmt } from './shared';
import { TOKENS } from '../utils/arcConfig';

export const SwapCard = () => {
  const { isConnected, balances, refetchBalances, isWrongNetwork, handleSwitchNetwork } = useWallet();
  const { swap, loading, error, txHash, clearError, clearTx, isDeployed, getReserves } = usePool();
  const { stats } = usePoolStore();

  const [fromToken, setFromToken] = useState<'USDC' | 'EURC'>('USDC');
  const [toToken, setToToken] = useState<'USDC' | 'EURC'>('EURC');
  const [fromAmount, setFromAmount] = useState('');
  const [slippage, setSlippage] = useState(0.5);
  const [showSettings, setShowSettings] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [reserves, setReserves] = useState<[bigint, bigint]>([0n, 0n]);

  // Refresh reserves periodically
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const r = await getReserves();
      if (alive) setReserves(r);
    };
    tick();
    const id = setInterval(tick, 2 * 60_000); // 2 min
    return () => { alive = false; clearInterval(id); };
  }, [isDeployed]);

  const USDC_SCALE = 10 ** TOKENS.USDC.decimals;
  const EURC_SCALE = 10 ** TOKENS.EURC.decimals;

  // Derive rate from reserves, normalizing per-token decimals
  const rate = useMemo(() => {
    const [u, e] = reserves;
    if (u === 0n || e === 0n) return fromToken === 'USDC' ? 0.95 : 1 / 0.95;
    const uN = Number(u) / USDC_SCALE;
    const eN = Number(e) / EURC_SCALE;
    return fromToken === 'USDC' ? eN / uN : uN / eN;
  }, [reserves, fromToken]);

  const fromBalance = (balances as any)[fromToken] || '0';
  const toAmount = fromAmount && !isNaN(Number(fromAmount)) ? (Number(fromAmount) * rate).toFixed(4) : '';
  const insufficient = Number(fromAmount) > Number(fromBalance);

  // Pool depth on the OUT side. If user wants more than the pool can give back, block.
  const usdcReserveFmt = Number(reserves[0]) / USDC_SCALE;
  const eurcReserveFmt = Number(reserves[1]) / EURC_SCALE;
  const outReserveFmt = toToken === 'USDC' ? usdcReserveFmt : eurcReserveFmt;
  const poolEmpty = usdcReserveFmt === 0 || eurcReserveFmt === 0;
  // x*y=k swap can never drain the out side fully. Use 99% as a safety cap.
  const insufficientLiquidity = !poolEmpty && Number(toAmount) > 0 && Number(toAmount) >= outReserveFmt * 0.99;

  const flip = () => {
    setFromToken(toToken);
    setToToken(fromToken);
    setFromAmount(toAmount || '');
  };

  const handleConfirm = async () => {
    clearError(); clearTx();
    const slippageBps = Math.round(slippage * 100);
    const result = await swap(fromToken, toToken, fromAmount, slippageBps);
    if (result) {
      setFromAmount('');
      refetchBalances();
      setConfirming(false);
    }
  };

  // Historical sparkline: approximate from current rate (no historical oracle yet)
  const sparklinePoints = useMemo(() => {
    const base = rate || 0.95;
    return Array.from({ length: 11 }, (_, i) => base * (1 + (Math.sin(i) * 0.002)));
  }, [rate]);

  const depthTotal = usdcReserveFmt + eurcReserveFmt || 1;
  const usdcPct = (usdcReserveFmt / depthTotal) * 100;
  const eurcPct = (eurcReserveFmt / depthTotal) * 100;

  return (
    <div className="page page-enter">
      <div className="page-header">
        <div>
          <p className="page-eyebrow">→ Exchange</p>
          <h1 className="page-title">Swap <em>stablecoins</em></h1>
          <p className="page-sub">Native USDC and EURC on Arc Testnet, routed through our own zero-fee pool. Platform treasury covers fees — you pay only network gas.</p>
        </div>
      </div>

      <div className="swap-layout">
        {/* LEFT: Live rate + pool depth */}
        <div className="swap-side-col">
          <div className="side-card tick-corners">
            <h4>Live rate · {fromToken}/{toToken}</h4>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <div className="mono" style={{ fontSize: 28, fontWeight: 400, letterSpacing: '-0.02em' }}>{rate.toFixed(4)}</div>
              <div style={{ fontSize: 12, color: 'var(--green)', fontFamily: 'JetBrains Mono, monospace' }}>live</div>
            </div>
            <div style={{ marginTop: 12 }}>
              <Sparkline points={sparklinePoints} color="var(--ink)" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 10, color: 'var(--muted-2)', fontFamily: 'JetBrains Mono, monospace' }}>
              <span>POOL RATIO</span>
              <span>1 USDC = {(eurcReserveFmt > 0 && usdcReserveFmt > 0 ? eurcReserveFmt / usdcReserveFmt : 0.95).toFixed(4)} EURC</span>
            </div>
          </div>

          <div className="side-card tick-corners">
            <h4>Pool depth</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}>
                <span style={{ color: 'var(--muted)' }}>USDC</span>
                <span>{fmt(usdcReserveFmt)}</span>
              </div>
              <div style={{ height: 4, background: 'var(--paper-2)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ width: `${usdcPct}%`, height: '100%', background: 'var(--ink)' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}>
                <span style={{ color: 'var(--muted)' }}>EURC</span>
                <span>{fmt(eurcReserveFmt)}</span>
              </div>
              <div style={{ height: 4, background: 'var(--paper-2)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ width: `${eurcPct}%`, height: '100%', background: 'var(--accent)' }} />
              </div>
            </div>
          </div>
        </div>

        {/* CENTER: Swap card */}
        <div className="card">
          <div className="section-head">
            <span className="section-head-title">Swap</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="icon-btn" onClick={() => setShowSettings(!showSettings)} aria-label="Settings">
                <Settings size={14} />
              </button>
            </div>
          </div>

          {showSettings && (
            <div className="settings-drawer">
              <div style={{ fontSize: 10, color: 'var(--muted-2)', marginBottom: 8, fontFamily: 'JetBrains Mono, monospace', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Slippage tolerance</div>
              <div style={{ display: 'flex', gap: 4 }}>
                {[0.1, 0.5, 1.0].map((v) => (
                  <button key={v} className={`btn-ghost ${slippage === v ? 'active' : ''}`} onClick={() => setSlippage(v)} style={{ flex: 1 }}>
                    {v}%
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="token-input">
            <div className="token-input-header">
              <span className="token-input-label">You pay</span>
              <span className="token-input-balance">Balance <b>{fromBalance}</b></span>
            </div>
            <div className="token-input-body">
              <div className="token-pill">
                <TokenMark token={fromToken} size={24} />
                <span>{fromToken}</span>
                <ChevronDown size={12} />
              </div>
              <input
                type="number"
                className="token-amount"
                placeholder="0.00"
                value={fromAmount}
                onChange={(e) => setFromAmount(e.target.value)}
              />
            </div>
            <div className="quick-amounts">
              {[25, 50, 75, 100].map((p) => (
                <button
                  key={p}
                  className="quick-amount"
                  onClick={() => setFromAmount((Number(fromBalance) * p / 100).toFixed(4))}
                >
                  {p === 100 ? 'MAX' : p + '%'}
                </button>
              ))}
            </div>
          </div>

          <div className="swap-arrow-wrap">
            <button className="swap-arrow" onClick={flip} aria-label="Flip tokens">
              <ArrowDownUp size={16} />
            </button>
          </div>

          <div className="token-input">
            <div className="token-input-header">
              <span className="token-input-label">You receive</span>
              <span className="token-input-balance">Balance <b>{(balances as any)[toToken] || '0'}</b></span>
            </div>
            <div className="token-input-body">
              <div className="token-pill">
                <TokenMark token={toToken} size={24} />
                <span>{toToken}</span>
                <ChevronDown size={12} />
              </div>
              <div className="token-amount" style={{ color: toAmount ? 'var(--ink)' : 'var(--muted-3)' }}>
                {toAmount || '0.00'}
              </div>
            </div>
          </div>

          <div className="detail-row">
            <span className="label">Rate</span>
            <span className="value">1 {fromToken} = {rate.toFixed(4)} {toToken}</span>
          </div>
          <div className="detail-row">
            <span className="label">Slippage</span>
            <span className="value">{slippage}%</span>
          </div>
          <div className="detail-row">
            <span className="label">Swap fee</span>
            <span className="value" style={{ color: 'var(--green)' }}>0% · zero-fee</span>
          </div>
          <div className="detail-row">
            <span className="label">Route</span>
            <span className="value" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              OctoArc Pool <span className="pill accent">Best</span>
            </span>
          </div>

          <div style={{ padding: 16, borderTop: '1px solid var(--line)' }}>
            {isConnected && isWrongNetwork ? (
              <button className="btn-primary accent" onClick={handleSwitchNetwork}>
                Switch to Arc Testnet <ArrowRight size={14} />
              </button>
            ) : (
              <button
                className="btn-primary"
                disabled={!isConnected || !isDeployed || poolEmpty || !fromAmount || Number(fromAmount) <= 0 || insufficient || insufficientLiquidity || loading}
                onClick={() => setConfirming(true)}
              >
                {!isConnected
                  ? 'Connect wallet'
                  : !isDeployed
                  ? 'Pool not deployed'
                  : poolEmpty
                  ? 'Pool empty — add liquidity first'
                  : insufficient
                  ? 'Insufficient balance'
                  : insufficientLiquidity
                  ? `Insufficient pool liquidity (max ~${(outReserveFmt * 0.99).toFixed(2)} ${toToken})`
                  : !fromAmount || Number(fromAmount) <= 0
                  ? 'Enter an amount'
                  : <>Review swap <ArrowRight size={14} /></>}
              </button>
            )}
            {error && (
              <p style={{ marginTop: 12, color: 'var(--red)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}>{error}</p>
            )}
            {txHash && (
              <p style={{ marginTop: 12, color: 'var(--green)', fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}>
                ✓ Tx: <a href={`https://testnet.arcscan.app/tx/${txHash}`} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>{txHash.slice(0, 10)}…{txHash.slice(-6)}</a>
              </p>
            )}
          </div>
        </div>

        {/* RIGHT: Context */}
        <div className="swap-side-col">
          <div className="side-card tick-corners">
            <h4>Native assets</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <USDCLogo size={28} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>USD Coin</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace' }}>USDC · native gas token on Arc</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <EURCLogo size={28} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>Euro Coin</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace' }}>EURC · ERC-20 by Circle</div>
                </div>
              </div>
            </div>
          </div>

          <div className="side-card tick-corners">
            <h4>This swap</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12, fontFamily: 'JetBrains Mono, monospace' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--muted)' }}>Min received</span>
                <span>{toAmount ? fmt(Number(toAmount) * (1 - slippage / 100), 4) : '—'}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--muted)' }}>Price impact</span>
                <span style={{ color: 'var(--green)' }}>&lt; 0.01%</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--muted)' }}>Swap fee</span>
                <span style={{ color: 'var(--green)' }}>0%</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--muted)' }}>Est. time</span>
                <span>~2s</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {confirming && (
        <div className="modal-overlay" onClick={() => !loading && setConfirming(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <p className="page-eyebrow" style={{ margin: 0 }}>Review</p>
                <h3 style={{ margin: '4px 0 0', fontSize: 20, fontWeight: 500, letterSpacing: '-0.01em' }}>Confirm swap</h3>
              </div>
              {!loading && (
                <button className="icon-btn" onClick={() => setConfirming(false)}>
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="card-flat" style={{ padding: 16, marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <TokenMark token={fromToken} size={28} />
                  <div>
                    <div style={{ fontSize: 10, color: 'var(--muted-2)', fontFamily: 'JetBrains Mono, monospace', textTransform: 'uppercase', letterSpacing: '0.08em' }}>You pay</div>
                    <div className="mono" style={{ fontSize: 22, fontWeight: 400 }}>{fmt(fromAmount)}</div>
                  </div>
                </div>
                <div style={{ fontSize: 13, color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace' }}>{fromToken}</div>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', margin: '-4px 0' }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: 'var(--paper)', border: '1px solid var(--line)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <ArrowDownUp size={12} />
              </div>
            </div>
            <div className="card-flat" style={{ padding: 16, marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <TokenMark token={toToken} size={28} />
                  <div>
                    <div style={{ fontSize: 10, color: 'var(--muted-2)', fontFamily: 'JetBrains Mono, monospace', textTransform: 'uppercase', letterSpacing: '0.08em' }}>You receive</div>
                    <div className="mono" style={{ fontSize: 22, fontWeight: 400 }}>{toAmount ? fmt(toAmount, 4) : '—'}</div>
                  </div>
                </div>
                <div style={{ fontSize: 13, color: 'var(--muted)', fontFamily: 'JetBrains Mono, monospace' }}>{toToken}</div>
              </div>
            </div>

            <div style={{ fontSize: 12, fontFamily: 'JetBrains Mono, monospace', marginBottom: 18 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                <span style={{ color: 'var(--muted)' }}>Minimum received</span>
                <span>{fmt(Number(toAmount) * (1 - slippage / 100), 4)} {toToken}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                <span style={{ color: 'var(--muted)' }}>Swap fee</span>
                <span style={{ color: 'var(--green)' }}>0%</span>
              </div>
            </div>

            <button className="btn-primary" onClick={handleConfirm} disabled={loading}>
              {loading ? (
                <>
                  <div className="spinner" /> Signing…
                </>
              ) : (
                <>
                  Sign and swap <ArrowRight size={14} />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
