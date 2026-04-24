import { useAccount, useBalance, useSwitchChain, useChainId, usePublicClient } from 'wagmi';
import { arcTestnet, EURC_ADDRESS, TOKENS } from '../utils/arcConfig';
import { useCallback, useEffect, useState } from 'react';
import { formatUnits, erc20Abi } from 'viem';

export const useWallet = () => {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  const publicClient = usePublicClient();

  // USDC is Arc's native gas coin
  const { data: nativeBalance, refetch: refetchNative } = useBalance({ address });

  // EURC — read directly so we use our ABI + known decimals, avoiding wagmi's
  // token-read fallback that was surfacing the native balance.
  const [eurcBal, setEurcBal] = useState<bigint>(0n);

  const refetchEurc = useCallback(async () => {
    if (!address || !publicClient) { setEurcBal(0n); return; }
    try {
      const bal = (await publicClient.readContract({
        address: EURC_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [address],
      })) as bigint;
      setEurcBal(bal);
    } catch {
      setEurcBal(0n);
    }
  }, [address, publicClient]);

  useEffect(() => {
    refetchEurc();
    const id = setInterval(refetchEurc, 15000);
    return () => clearInterval(id);
  }, [refetchEurc]);

  const isWrongNetwork = isConnected && chainId !== arcTestnet.id;
  const handleSwitchNetwork = () => switchChain({ chainId: arcTestnet.id });
  useEffect(() => { if (isWrongNetwork) handleSwitchNetwork(); }, [isWrongNetwork]);

  const shortenAddress = (addr?: string) => (addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : '');

  const formatBigint = (val: bigint | undefined, decimals: number) => {
    if (val === undefined) return '0.00';
    try { return parseFloat(formatUnits(val, decimals)).toFixed(4); }
    catch { return '0.00'; }
  };

  const nativeFormatted = formatBigint(nativeBalance?.value, TOKENS.USDC.decimals);
  const eurcFormatted = formatBigint(eurcBal, TOKENS.EURC.decimals);

  return {
    address,
    isConnected,
    shortenAddress: shortenAddress(address),
    balances: {
      GAS: nativeFormatted,
      USDC: nativeFormatted,
      EURC: eurcFormatted,
    },
    refetchBalances: () => {
      refetchNative();
      refetchEurc();
    },
    isWrongNetwork,
    handleSwitchNetwork,
  };
};
