CREATE TABLE submissions (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	-- Google account email, taken from the verified Cloudflare Access token
	email TEXT NOT NULL,
	name TEXT NOT NULL,
	profile_url TEXT NOT NULL,
	blog_title TEXT NOT NULL,
	blog_url TEXT NOT NULL,
	-- blog_url without scheme, fragment and trailing slash, used to find duplicates
	blog_url_key TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
	created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
	reviewed_at TEXT,
	reviewed_by TEXT,
	rejection_note TEXT
);

-- A rejected post may be submitted again
CREATE UNIQUE INDEX submissions_active_blog_url ON submissions (blog_url_key) WHERE status != 'rejected';
CREATE INDEX submissions_email_created_at ON submissions (email, created_at);
CREATE INDEX submissions_status_reviewed_at ON submissions (status, reviewed_at);
