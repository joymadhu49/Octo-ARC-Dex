import solc from 'solc';
import fs from 'fs';
import path from 'path';
import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { arcTestnet } from '../src/utils/arcConfig';
import 'dotenv/config';

const pk = process.env.DEPLOYER_PRIVATE_KEY as `0x${string}` | undefined;
if (!pk) {
  console.error('Set DEPLOYER_PRIVATE_KEY in .env (the wallet must hold some USDC on Arc Testnet for gas).');
  process.exit(1);
}
const eurc = (process.env.VITE_EURC_ADDRESS || '').trim() as `0x${string}`;
if (!eurc) {
  console.error('VITE_EURC_ADDRESS missing from .env');
  process.exit(1);
}
// USDC is native on Arc — no token address needed as a constructor arg.

// --- Compile ---
const source = fs.readFileSync(path.join('contracts', 'OctoArcPool.sol'), 'utf8');
const input = {
  language: 'Solidity',
  sources: { 'OctoArcPool.sol': { content: source } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode'] } },
  },
};
const out = JSON.parse(solc.compile(JSON.stringify(input)));
if (out.errors?.some((e: any) => e.severity === 'error')) {
  console.error(out.errors);
  process.exit(1);
}
const artifact = out.contracts['OctoArcPool.sol']['OctoArcPool'];
fs.writeFileSync('OctoArcPool.abi.json', JSON.stringify(artifact.abi, null, 2));

// --- Deploy ---
const account = privateKeyToAccount(pk);
const rpc = (process.env.ARC_RPC_URL || process.env.VITE_ARC_RPC_URL || '').trim() || undefined;
const wallet = createWalletClient({ account, chain: arcTestnet, transport: http(rpc) });
const pub = createPublicClient({ chain: arcTestnet, transport: http(rpc) });

async function main() {
  console.log('Deploying from:', account.address);
  console.log('EURC:', eurc, '(USDC is the native gas coin on Arc — no address needed)');

  const hash = await (wallet as any).deployContract({
    abi: artifact.abi,
    bytecode: ('0x' + artifact.evm.bytecode.object) as `0x${string}`,
    args: [eurc],
    chain: arcTestnet,
  });
  console.log('Tx:', hash);
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (!receipt.contractAddress) throw new Error('No contract address in receipt');
  console.log('\n✅ OctoArcPool deployed at:', receipt.contractAddress);
  console.log('\nAdd these to your .env:');
  console.log(`VITE_POOL_ADDRESS=${receipt.contractAddress}`);
  console.log(`POOL_ADDRESS=${receipt.contractAddress}`);

  fs.writeFileSync('deployed.json', JSON.stringify({
    pool: receipt.contractAddress, eurc, deployer: account.address, txHash: hash,
  }, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
