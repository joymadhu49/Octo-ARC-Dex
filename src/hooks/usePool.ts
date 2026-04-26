import { useState, useCallback, useMemo } from 'react';
import { useWalletClient, useAccount, usePublicClient } from 'wagmi';
import { parseUnits, formatUnits, Address, erc20Abi, createPublicClient, http } from 'viem';
import { USDC_ADDRESS, EURC_ADDRESS, TOKENS, arcTestnet } from '../utils/arcConfig';
import { usePoolStore } from '../store/usePoolStore';

const env = (import.meta as any).env ?? {};
const POOL_ADDRESS = (env.VITE_POOL_ADDRESS || '').trim() as Address | '';

// ABI for the redesigned pool: USDC is native (payable), EURC is ERC20.
const POOL_ABI = [
  { inputs: [{ name: 'eurcAmtDesired', type: 'uint256' }], name: 'addLiquidity', outputs: [{ name: 'usdcUsed', type: 'uint256' }, { name: 'eurcUsed', type: 'uint256' }, { name: 'shares', type: 'uint256' }], stateMutability: 'payable', type: 'function' },
  { inputs: [{ name: 'sharesBurn', type: 'uint256' }], name: 'removeLiquidity', outputs: [{ name: 'usdcOut', type: 'uint256' }, { name: 'eurcOut', type: 'uint256' }], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: 'minOut', type: 'uint256' }], name: 'swapUSDCForEURC', outputs: [{ name: 'amountOut', type: 'uint256' }], stateMutability: 'payable', type: 'function' },
  { inputs: [{ name: 'amountIn', type: 'uint256' }, { name: 'minOut', type: 'uint256' }], name: 'swapEURCForUSDC', outputs: [{ name: 'amountOut', type: 'uint256' }], stateMutability: 'nonpayable', type: 'function' },
  { inputs: [{ name: 'usdcIn', type: 'bool' }, { name: 'amountIn', type: 'uint256' }], name: 'quote', outputs: [{ name: 'amountOut', type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'getReserves', outputs: [{ type: 'uint256' }, { type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [{ type: 'address' }], name: 'sharesOf', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
  { inputs: [], name: 'totalShares', outputs: [{ type: 'uint256' }], stateMutability: 'view', type: 'function' },
] as const;

const BPS_DENOM = 10000n;

export const usePool = () => {
  const { data: walletClient } = useWalletClient();
  const wagmiPublicClient = usePublicClient();
  const { address, isConnected } = useAccount();
  const addActivity = usePoolStore((s) => s.addActivity);

  // Fallback publicClient so on-chain reads never depend on wagmi's init state.
  // wagmi's usePublicClient() can return undefined during chain switches or when
  // the user is on a non-configured chain, which made writes spuriously fail.
  const fallbackPublicClient = useMemo(
    () => createPublicClient({
      chain: arcTestnet,
      transport: http((import.meta as any).env?.VITE_ARC_RPC_URL || undefined),
    }),
    [],
  );
  const publicClient: any = wagmiPublicClient ?? fallbackPublicClient;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');
  const [txHash, setTxHash] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);
  const clearTx = useCallback(() => setTxHash(null), []);

  // Write guard — these are the only things a signing tx actually needs.
  const writeGuard = (): string | null => {
    if (!POOL_ADDRESS) return 'Pool not deployed. Set VITE_POOL_ADDRESS.';
    if (!address) return 'Wallet not connected — no address.';
    if (!isConnected) return 'Wallet not connected — please reconnect.';
    // walletClient is undefined when wagmi sees the wallet on a non-configured chain.
    if (!walletClient) return 'Wrong network. Switch your wallet to Arc Testnet (5042002) and try again.';
    return null;
  };

  const ensureEurcAllowance = async (amount: bigint) => {
    const allowance = (await (publicClient as any).readContract({
      address: EURC_ADDRESS as Address, abi: erc20Abi, functionName: 'allowance',
      args: [address as Address, POOL_ADDRESS as Address],
    })) as bigint;
    if (allowance < amount) {
      setStatus('Approving EURC…');
      const hash = await walletClient!.writeContract({
        address: EURC_ADDRESS as Address, abi: erc20Abi, account: address as Address,
        functionName: 'approve', args: [POOL_ADDRESS as Address, amount], chain: arcTestnet,
      });
      setStatus('Waiting for EURC approval…');
      await publicClient!.waitForTransactionReceipt({ hash });
    }
  };

  const swap = async (fromToken: string, _toToken: string, amount: string, slippageBps = 50) => {
    const err = writeGuard(); if (err) { setError(err); return null; }
    const parsed = parseFloat(amount);
    if (isNaN(parsed) || parsed <= 0) { setError('Invalid amount.'); return null; }

    setLoading(true); setError(null); setTxHash(null); setStatus('Preparing swap…');
    try {
      const usdcIn = fromToken === 'USDC';
      const decIn = usdcIn ? TOKENS.USDC.decimals : TOKENS.EURC.decimals;
      const amountIn = parseUnits(amount, decIn);

      const quoteOut = (await (publicClient as any).readContract({
        address: POOL_ADDRESS as Address, abi: POOL_ABI, functionName: 'quote',
        args: [usdcIn, amountIn],
      })) as bigint;
      const minOut = (quoteOut * (BPS_DENOM - BigInt(slippageBps))) / BPS_DENOM;

      let hash: `0x${string}`;
      if (usdcIn) {
        // USDC is native — sent via value, no approve.
        setStatus('Submitting swap (USDC → EURC)…');
        hash = await walletClient!.writeContract({
          address: POOL_ADDRESS as Address, abi: POOL_ABI, account: address as Address,
          functionName: 'swapUSDCForEURC', args: [minOut],
          value: amountIn, chain: arcTestnet,
        });
      } else {
        await ensureEurcAllowance(amountIn);
        setStatus('Submitting swap (EURC → USDC)…');
        hash = await walletClient!.writeContract({
          address: POOL_ADDRESS as Address, abi: POOL_ABI, account: address as Address,
          functionName: 'swapEURCForUSDC', args: [amountIn, minOut], chain: arcTestnet,
        });
      }
      setTxHash(hash);
      setStatus('Waiting for confirmation…');
      await publicClient!.waitForTransactionReceipt({ hash });
      setStatus('Swap confirmed ✓');
      const fmtIn = `${parseFloat(amount).toFixed(fromToken === 'USDC' ? 2 : 2)} ${fromToken}`;
      const outHuman = Number(quoteOut) / (fromToken === 'USDC' ? 10 ** TOKENS.EURC.decimals : 10 ** TOKENS.USDC.decimals);
      addActivity({
        type: 'swap',
        desc: `${fmtIn} → ${outHuman.toFixed(2)} ${fromToken === 'USDC' ? 'EURC' : 'USDC'}`,
        time: 'now',
        timestamp: Date.now(),
        txHash: hash,
      });
      return { txHash: hash, amountOut: quoteOut };
    } catch (e: any) {
      console.error('Swap error:', e);
      setError(e?.shortMessage || e?.message || 'Swap failed.');
      return null;
    } finally {
      setLoading(false);
      setTimeout(() => setStatus(''), 3000);
    }
  };

  const addLiquidity = async (usdcAmount: string, eurcAmount: string) => {
    const err = writeGuard(); if (err) { setError(err); return null; }
    const pu = parseFloat(usdcAmount), pe = parseFloat(eurcAmount);
    if (isNaN(pu) || pu <= 0 || isNaN(pe) || pe <= 0) { setError('Enter valid USDC & EURC amounts.'); return null; }

    setLoading(true); setError(null); setTxHash(null); setStatus('Preparing…');
    try {
      const valUSDC = parseUnits(usdcAmount, TOKENS.USDC.decimals);
      const valEURC = parseUnits(eurcAmount, TOKENS.EURC.decimals);

      await ensureEurcAllowance(valEURC);

      setStatus('Adding liquidity…');
      const hash = await walletClient!.writeContract({
        address: POOL_ADDRESS as Address, abi: POOL_ABI, account: address as Address,
        functionName: 'addLiquidity', args: [valEURC],
        value: valUSDC, chain: arcTestnet,
      });
      setTxHash(hash);
      setStatus('Waiting for confirmation…');
      await publicClient!.waitForTransactionReceipt({ hash });
      setStatus('Liquidity added ✓');
      addActivity({
        type: 'add',
        desc: `Added ${parseFloat(usdcAmount).toFixed(2)} USDC + ${parseFloat(eurcAmount).toFixed(2)} EURC`,
        time: 'now',
        timestamp: Date.now(),
        txHash: hash,
      });
      return hash;
    } catch (e: any) {
      console.error('addLiquidity error:', e);
      setError(e?.shortMessage || e?.message || 'Add liquidity failed.');
      return null;
    } finally {
      setLoading(false);
      setTimeout(() => setStatus(''), 3000);
    }
  };

  const removeLiquidity = async (sharesAmount: string) => {
    const err = writeGuard(); if (err) { setError(err); return null; }
    let sharesBurn: bigint;
    try { sharesBurn = BigInt(sharesAmount); } catch { setError('Invalid shares.'); return null; }
    if (sharesBurn <= 0n) { setError('Shares must be > 0.'); return null; }

    setLoading(true); setError(null); setTxHash(null); setStatus('Removing liquidity…');
    try {
      const hash = await walletClient!.writeContract({
        address: POOL_ADDRESS as Address, abi: POOL_ABI, account: address as Address,
        functionName: 'removeLiquidity', args: [sharesBurn], chain: arcTestnet,
      });
      setTxHash(hash);
      await publicClient!.waitForTransactionReceipt({ hash });
      setStatus('Liquidity removed ✓');
      addActivity({
        type: 'remove',
        desc: `Removed ${sharesAmount.slice(0, 10)}… shares`,
        time: 'now',
        timestamp: Date.now(),
        txHash: hash,
      });
      return hash;
    } catch (e: any) {
      console.error('removeLiquidity error:', e);
      setError(e?.shortMessage || e?.message || 'Remove liquidity failed.');
      return null;
    } finally {
      setLoading(false);
      setTimeout(() => setStatus(''), 3000);
    }
  };

  const getMyShares = async (): Promise<bigint> => {
    if (!POOL_ADDRESS || !address || !publicClient) return 0n;
    try {
      return (await (publicClient as any).readContract({
        address: POOL_ADDRESS as Address, abi: POOL_ABI, functionName: 'sharesOf', args: [address],
      })) as bigint;
    } catch { return 0n; }
  };

  const getReserves = async (): Promise<[bigint, bigint]> => {
    if (!POOL_ADDRESS || !publicClient) return [0n, 0n];
    try {
      return (await (publicClient as any).readContract({
        address: POOL_ADDRESS as Address, abi: POOL_ABI, functionName: 'getReserves',
      })) as [bigint, bigint];
    } catch { return [0n, 0n]; }
  };

  const getTotalShares = async (): Promise<bigint> => {
    if (!POOL_ADDRESS || !publicClient) return 0n;
    try {
      return (await (publicClient as any).readContract({
        address: POOL_ADDRESS as Address, abi: POOL_ABI, functionName: 'totalShares',
      })) as bigint;
    } catch { return 0n; }
  };

  return {
    swap, addLiquidity, removeLiquidity,
    getMyShares, getReserves, getTotalShares,
    loading, error, status, txHash,
    clearError, clearTx,
    poolAddress: POOL_ADDRESS,
    isDeployed: !!POOL_ADDRESS,
  };
};

export { formatUnits };
