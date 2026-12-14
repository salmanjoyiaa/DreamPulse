/**
 * Local persistence. In the app this is SQLite (tauri-plugin-sql): the offline queue survives
 * crashes and restarts. In a browser preview it is localStorage.
 */
import { isTauri } from "./native";

export type QueuedOp = { id: number; fn: string; args: Record<string, unknown>; created_at: number; attempts: number };

type Db = { execute(q: string, a?: unknown[]): Promise<unknown>; select<T>(q: string, a?: unknown[]): Promise<T> };
let dbPromise: Promise<Db> | null = null;

function db(): Promise<Db> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const { default: Database } = await import("@tauri-apps/plugin-sql");
      const d = (await Database.load("sqlite:dreampulse.db")) as unknown as Db;
      await d.execute("create table if not exists queue (id integer primary key autoincrement, fn text not null, args text not null, created_at integer not null, attempts integer not null default 0)");
      await d.execute("create table if not exists kv (key text primary key, value text not null)");
      return d;
    })();
  }
  return dbPromise;
}

const LS_Q = "dp.queue";
const lsQueue = (): QueuedOp[] => JSON.parse(localStorage.getItem(LS_Q) ?? "[]");

export const store = {
  async enqueue(fn: string, args: Record<string, unknown>): Promise<void> {
    if (!isTauri) {
      const q = lsQueue();
      q.push({ id: (q.at(-1)?.id ?? 0) + 1, fn, args, created_at: Date.now(), attempts: 0 });
      localStorage.setItem(LS_Q, JSON.stringify(q));
      return;
    }
    await (await db()).execute("insert into queue (fn, args, created_at) values ($1, $2, $3)", [fn, JSON.stringify(args), Date.now()]);
  },
  async pending(limit = 50): Promise<QueuedOp[]> {
    if (!isTauri) return lsQueue().slice(0, limit);
    const rows = await (await db()).select<{ id: number; fn: string; args: string; created_at: number; attempts: number }[]>("select * from queue order by id limit $1", [limit]);
    return rows.map((r) => ({ ...r, args: JSON.parse(r.args) }));
  },
  async remove(id: number): Promise<void> {
    if (!isTauri) return localStorage.setItem(LS_Q, JSON.stringify(lsQueue().filter((o) => o.id !== id)));
    await (await db()).execute("delete from queue where id = $1", [id]);
  },
  async bump(id: number): Promise<void> {
    if (!isTauri) return localStorage.setItem(LS_Q, JSON.stringify(lsQueue().map((o) => (o.id === id ? { ...o, attempts: o.attempts + 1 } : o))));
    await (await db()).execute("update queue set attempts = attempts + 1 where id = $1", [id]);
  },
  async depth(): Promise<number> {
    if (!isTauri) return lsQueue().length;
    const r = await (await db()).select<{ n: number }[]>("select count(*) as n from queue");
    return Number(r[0]?.n ?? 0);
  },
  async clearQueue(): Promise<void> {
    if (!isTauri) return localStorage.removeItem(LS_Q);
    await (await db()).execute("delete from queue");
  },
  async get(key: string): Promise<string | null> {
    if (!isTauri) return localStorage.getItem(`dp.kv.${key}`);
    const r = await (await db()).select<{ value: string }[]>("select value from kv where key = $1", [key]);
    return r[0]?.value ?? null;
  },
  async set(key: string, value: string | null): Promise<void> {
    if (!isTauri) return value === null ? localStorage.removeItem(`dp.kv.${key}`) : localStorage.setItem(`dp.kv.${key}`, value);
    if (value === null) await (await db()).execute("delete from kv where key = $1", [key]);
    else await (await db()).execute("insert into kv (key, value) values ($1, $2) on conflict(key) do update set value = excluded.value", [key, value]);
  },
};
