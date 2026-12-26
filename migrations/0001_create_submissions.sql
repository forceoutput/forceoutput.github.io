CREATE TABLE submissions (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	-- Google account email, taken from the verified Cloudflare Access token
	email TEXT NOT NULL,
	name TEXT NOT NULL,
	profile_url TEXT NOT NULL,
	blog_title TEXT NOT NULL,
	blog_url TEXT NOT NULL,
	-- Two submissions with the same key are for the same post
	blog_url_key TEXT NOT NULL,
	-- Coarser than blog_url_key: points the reviewer to possible duplicates
	blog_url_hint TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
	created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
	reviewed_at TEXT,
	reviewed_by TEXT,
	rejection_note TEXT
);

-- Several people may wait with the same post, but only one of them can be approved
CREATE UNIQUE INDEX submissions_pending_blog_url ON submissions (email, blog_url_key) WHERE status = 'pending';
CREATE UNIQUE INDEX submissions_approved_blog_url ON submissions (blog_url_key) WHERE status = 'approved';
CREATE INDEX submissions_blog_url_hint ON submissions (blog_url_hint);
CREATE INDEX submissions_email_created_at ON submissions (email, created_at);
CREATE INDEX submissions_status_reviewed_at ON submissions (status, reviewed_at);
