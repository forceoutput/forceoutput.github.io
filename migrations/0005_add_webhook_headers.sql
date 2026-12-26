-- JSON: [{ "name": "Authorization", "value": "Bearer ..." }]. The values are secrets.
ALTER TABLE webhooks ADD COLUMN headers TEXT NOT NULL DEFAULT '[]';
