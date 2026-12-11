-- 0003_contact_messages — the owner's inbox record, per owner-accounts.md
-- "Contact": id "msg_" + 16 hex, path, payload JSON (name, email, message),
-- created_at ISO time. Recreated because 0001's shape does not match.
DROP TABLE IF EXISTS shipsite_contact_messages;
CREATE TABLE shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  path TEXT,
  payload TEXT,
  created_at TEXT NOT NULL
);
