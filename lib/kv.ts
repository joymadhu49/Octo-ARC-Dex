/**
 * KV abstraction.
 * - Production: Upstash Redis (set UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN on Vercel).
 * - Local dev without Upstash: in-memory Map (data is lost on restart, fine for testing).
 */
import { Redis } from '@upstash/redis';

export interface KV {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: any): Promise<void>;
  sadd(setKey: string, ...members: string[]): Promise<void>;
  smembers(setKey: string): Promise<string[]>;
  mget<T>(keys: string[]): Promise<(T | null)[]>;
}

function makeUpstash(url: string, token: string): KV {
  const r = new Redis({ url, token });
  return {
    async get<T>(key: string) { return (await r.get(key)) as T | null; },
    async set(key, value) { await r.set(key, value); },
    async sadd(setKey, ...members) {
      if (!members.length) return;
      const [first, ...rest] = members;
      await r.sadd(setKey, first, ...rest);
    },
    async smembers(setKey) { return (await r.smembers(setKey)) as string[]; },
    async mget<T>(keys: string[]) {
      if (keys.length === 0) return [];
      return (await r.mget(...keys)) as (T | null)[];
    },
  };
}

function makeMemory(): KV {
  const store = new Map<string, any>();
  const sets = new Map<string, Set<string>>();
  return {
    async get<T>(key: string) { return (store.get(key) as T) ?? null; },
    async set(key, value) { store.set(key, value); },
    async sadd(setKey, ...members) {
      let s = sets.get(setKey);
      if (!s) { s = new Set(); sets.set(setKey, s); }
      for (const m of members) s.add(m);
    },
    async smembers(setKey) { return Array.from(sets.get(setKey) ?? []); },
    async mget<T>(keys: string[]) { return keys.map((k) => (store.get(k) as T) ?? null); },
  };
}

let kv: KV | null = null;
export function getKV(): KV {
  if (kv) return kv;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    kv = makeUpstash(url, token);
  } else {
    console.warn('[kv] UPSTASH_REDIS_REST_URL/TOKEN not set — using in-memory store (dev only).');
    kv = makeMemory();
  }
  return kv;
}
