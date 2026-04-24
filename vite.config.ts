import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import { nodePolyfills } from 'vite-plugin-node-polyfills';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [react(), tailwindcss(), nodePolyfills({ protocolImports: true })],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: {
        // Don't reload the browser when server-side ledger files change — otherwise
        // every points.json write causes a page reload and wipes UI state (active tab, etc).
        ignored: [
          '**/points.json',
          '**/deployed.json',
          '**/OctoArcPool.abi.json',
          '**/graphify-out/**',
        ],
      },
    },
  };
});
