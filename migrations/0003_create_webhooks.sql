CREATE TABLE webhooks (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	name TEXT NOT NULL,
	-- A secret: anyone who knows it can post to the channel
	url TEXT NOT NULL UNIQUE,
	created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
	created_by TEXT NOT NULL,
	last_sent_at TEXT,
	-- An HTTP status, 'timeout' or 'unreachable'
	last_result TEXT,
	-- Kept when a later one succeeds, so that a lost notification stays visible
	last_failed_at TEXT,
	last_failure TEXT
);
