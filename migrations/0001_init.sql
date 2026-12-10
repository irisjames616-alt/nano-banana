-- 0001_init — tables from .shipsite/plan/backend-contract.md
CREATE TABLE IF NOT EXISTS accounts (
  google_sub TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'free',
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  session_id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_sub ON sessions(google_sub);
CREATE TABLE IF NOT EXISTS usage_allowances (
  visitor_key TEXT NOT NULL,
  account_sub TEXT,
  period_start TEXT NOT NULL,
  period_kind TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (visitor_key, period_kind, period_start)
);
CREATE INDEX IF NOT EXISTS idx_usage_account ON usage_allowances(account_sub);
CREATE TABLE IF NOT EXISTS credits_ledger (
  id TEXT PRIMARY KEY,
  account_sub TEXT NOT NULL,
  delta INTEGER NOT NULL,
  kind TEXT NOT NULL,
  order_id TEXT,
  expires_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_credits_sub ON credits_ledger(account_sub);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  account_sub TEXT,
  plan_id TEXT NOT NULL,
  status TEXT NOT NULL,
  provider_ref TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_sub ON orders(account_sub);
CREATE TABLE IF NOT EXISTS generation_history (
  id TEXT PRIMARY KEY,
  account_sub TEXT,
  visitor_key TEXT NOT NULL,
  prompt TEXT NOT NULL,
  model TEXT NOT NULL,
  resolution TEXT NOT NULL,
  result_url TEXT,
  credit_cost INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gen_sub ON generation_history(account_sub);
CREATE INDEX IF NOT EXISTS idx_gen_created ON generation_history(created_at);
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message TEXT NOT NULL,
  email TEXT,
  created_at INTEGER NOT NULL
);
