import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { lock } from "proper-lockfile";
import { Cart } from "./products";
export type EventName = "lead" | "paid" | "reminder" | "details";
export type Job = {
  kind: EventName;
  channel: "mail" | "wa";
  owner: boolean;
  attempts: number;
  due: number;
  item?: number;
};
export type Lead = Cart & {
  date: number;
  name: string;
  email: string;
  phone: string;
  address: string;
  consent: boolean;
  reminded: boolean;
  replies: string[];
  jobs: Job[];
};
type DB = { leads: Lead[]; revision: number; exported: number };
export function enqueue(l: Lead, kind: EventName) {
  for (const owner of [false, true]) {
    if (owner && kind === "reminder") continue;
    for (const channel of ["mail", "wa"] as const) {
      if (!owner && channel === "wa" && !l.consent) continue;
      l.jobs.push({ kind, channel, owner, attempts: 0, due: Date.now() });
    }
  }
}
export async function transaction<T>(
  fn: (db: DB) => T | Promise<T>,
): Promise<T> {
  await mkdir("data", { recursive: true });
  const release = await lock("data", {
    retries: { retries: 50, minTimeout: 50, maxTimeout: 300 },
    stale: 30000,
  });
  try {
    const raw = await readFile("data/leads.json", "utf8").catch((e) => {
      if (e.code === "ENOENT") return "";
      throw e;
    });
    const db: DB = raw
      ? JSON.parse(raw)
      : { leads: [], revision: 0, exported: 0 };
    const result = await fn(db);
    const next = JSON.stringify(db, null, 2);
    if (next !== raw) {
      await writeFile("data/leads.tmp", next);
      await rename("data/leads.tmp", "data/leads.json");
    }
    return result;
  } finally {
    await release();
  }
}
export const view = ({ id, items, order, payment }: Lead): Cart => ({
  id,
  items,
  order,
  payment,
});
