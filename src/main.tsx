import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WagmiProvider, createConfig, http } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { injected, walletConnect, coinbaseWallet, metaMask } from 'wagmi/connectors';
import App from './App.tsx';
import { arcTestnet } from './utils/arcConfig.ts';
import './index.css';

const env = (import.meta as any).env ?? {};
const wcProjectId: string | undefined = env.VITE_WALLETCONNECT_PROJECT_ID?.trim() || undefined;

const connectors = [
  injected({ shimDisconnect: true }),
  metaMask(),
  coinbaseWallet({ appName: 'OctoArc DEX' }),
  ...(wcProjectId
    ? [
        walletConnect({
          projectId: wcProjectId,
          metadata: {
            name: 'OctoArc DEX',
            description: 'Zero-fee USDC/EURC swaps on Arc Testnet',
            url: typeof window !== 'undefined' ? window.location.origin : 'https://octoarc.local',
            icons: ['https://arcscan.app/favicon.ico'],
          },
          showQrModal: true,
        }),
      ]
    : []),
];

if (!wcProjectId) {
  console.warn(
    '[OctoArc] VITE_WALLETCONNECT_PROJECT_ID is not set — WalletConnect (mobile QR) is disabled. Get one at https://cloud.walletconnect.com',
  );
}

const config = createConfig({
  chains: [arcTestnet],
  connectors,
  transports: {
    [arcTestnet.id]: http(),
  },
});

const queryClient = new QueryClient();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </WagmiProvider>
  </StrictMode>,
);
