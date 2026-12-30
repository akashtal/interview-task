-- Automatically initialised by lib/event-db.ts
PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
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
  
