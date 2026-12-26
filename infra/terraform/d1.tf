# Only the database. wrangler applies the tables (migrations/), and wrangler.jsonc finds the
# database by this name.
resource "cloudflare_d1_database" "forceoutput" {
  account_id = var.account_id
  name       = "forceoutput"

  # No primary_location_hint on purpose: it can only be set at creation, so adding it later, or
  # importing a database without it, would make Terraform replace the database.

  lifecycle {
    # Replacing or destroying the database deletes every submission
    prevent_destroy = true
  }
}
