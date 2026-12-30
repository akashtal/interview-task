import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Registration } from "./event-config";
let connection: DatabaseSync | undefined;
export function db() {
  if (connection) return connection;
  const directory = resolve(
    /* turbopackIgnore: true */ process.env.EVENT_DATA_DIR || "data/event",
  );
  mkdirSync(directory, { recursive: true });
  connection = new DatabaseSync(resolve(directory, "portal.sqlite"));
  connection.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS registrations (
      id TEXT PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, submission_key TEXT UNIQUE NOT NULL,
      created TEXT NOT NULL, details TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Awaiting payment',
      payment_status TEXT NOT NULL DEFAULT 'Unpaid', amount INTEGER NOT NULL CHECK(amount=100),
      order_id TEXT UNIQUE, payment_id TEXT UNIQUE, paid_at TEXT, order_lock INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS uploads (
      id TEXT PRIMARY KEY, registration_id TEXT NOT NULL REFERENCES registrations(id),
      name TEXT NOT NULL, mime TEXT NOT NULL, kind TEXT NOT NULL, bytes BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY, registration_id TEXT NOT NULL REFERENCES registrations(id),
      order_id TEXT NOT NULL, amount INTEGER NOT NULL, status TEXT NOT NULL, updated TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY, registration_id TEXT NOT NULL REFERENCES registrations(id),
      event_key TEXT UNIQUE NOT NULL, kind TEXT NOT NULL, message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Queued', attempts INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS audit (
      id INTEGER PRIMARY KEY, registration_id TEXT NOT NULL REFERENCES registrations(id),
      created TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, reason TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires INTEGER NOT NULL);
  `);
  return connection;
}
export function atomic<T>(fn: () => T): T {
  db().exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db().exec("COMMIT");
    return result;
  } catch (e) {
    db().exec("ROLLBACK");
    throw e;
  }
}
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const secret = () => randomBytes(32).toString("hex");
export function equal(a: string, b: string) {
  return (
    !!a && !!b && timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)))
  );
}
export function readRegistration(id: string): Registration | undefined {
  const row = db()
    .prepare(
      "SELECT id, created, details, status, payment_status, amount, order_id, payment_id, paid_at FROM registrations WHERE id=?",
    )
    .get(id);
  if (!row) return;
  const { details, ...rest } = row;
  return { ...JSON.parse(String(details)), ...rest } as Registration;
}
export function owned(id: string, token: string) {
  return !!db()
    .prepare("SELECT id FROM registrations WHERE id=? AND token_hash=?")
    .get(id, hash(token));
}
export function audit(
  id: string,
  actor: string,
  action: string,
  reason: string,
) {
  db()
    .prepare(
      "INSERT INTO audit(registration_id,created,actor,action,reason) VALUES(?,?,?,?,?)",
    )
    .run(id, new Date().toISOString(), actor, action, reason);
}
export function admin(req: Request) {
  const cookie = req.headers
    .get("cookie")
    ?.match(/(?:^|; )mazel_admin=([a-f0-9]{64})(?:;|$)/)?.[1];
  return (
    !!cookie &&
    !!db()
      .prepare(
        "SELECT token_hash FROM sessions WHERE token_hash=? AND expires>?",
      )
      .get(hash(cookie), Date.now())
  );
}
export function limit(key: string, max: number, windowMs: number) {
  return atomic(() => {
    db().prepare("DELETE FROM limits WHERE expires<?").run(Date.now());
    db()
      .prepare(
        "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1",
      )
      .run(key, Date.now() + windowMs);
    return (
      Number(
        db().prepare("SELECT hits FROM limits WHERE key=?").get(key)?.hits,
      ) <= max
    );
  });
}
