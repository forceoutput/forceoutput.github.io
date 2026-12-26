-- One row per page that has an access counter
CREATE TABLE page_views (
	page TEXT PRIMARY KEY,
	views INTEGER NOT NULL
);
