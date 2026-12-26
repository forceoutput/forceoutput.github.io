locals {
  hostname     = "forceoutput.${var.workers_subdomain}.workers.dev"
  admin_emails = sort([for email in var.admin_emails : lower(email)])

  # Always a list, also when empty: without a value the provider would keep the old exclusions
  blocked = [for email in sort([for email in var.blocked_emails : lower(email)]) : { email = { email = email } }]
}

resource "cloudflare_zero_trust_access_identity_provider" "google" {
  account_id = var.account_id
  name       = "Google"
  type       = "google"

  config = {
    client_id     = var.google_client_id
    client_secret = var.google_client_secret
  }
}

resource "cloudflare_zero_trust_access_policy" "members" {
  account_id = var.account_id
  name       = "forceoutput members"
  decision   = "allow"

  include = [{
    login_method = {
      id = cloudflare_zero_trust_access_identity_provider.google.id
    }
  }]

  exclude = local.blocked
}

resource "cloudflare_zero_trust_access_policy" "admins" {
  account_id = var.account_id
  name       = "forceoutput admins"
  decision   = "allow"

  include = [for email in local.admin_emails : {
    email = {
      email = email
    }
  }]
}

# A destination covers the path itself and everything below it, such as /apply/__data.json. Query
# strings (form actions: ?/approve) are not part of the match. The public pages stay outside.
resource "cloudflare_zero_trust_access_application" "members" {
  account_id = var.account_id
  name       = "forceoutput"
  type       = "self_hosted"

  destinations = [
    { type = "public", uri = "${local.hostname}/apply" },
    { type = "public", uri = "${local.hostname}/my" },
  ]

  allowed_idps              = [cloudflare_zero_trust_access_identity_provider.google.id]
  auto_redirect_to_identity = true
  session_duration          = var.member_session_duration

  http_only_cookie_attribute = true
  same_site_cookie_attribute = "lax"

  policies = [{
    id         = cloudflare_zero_trust_access_policy.members.id
    precedence = 1
  }]
}

resource "cloudflare_zero_trust_access_application" "admin" {
  account_id = var.account_id
  name       = "forceoutput admin"
  type       = "self_hosted"

  destinations = [
    { type = "public", uri = "${local.hostname}/admin" },
  ]

  allowed_idps              = [cloudflare_zero_trust_access_identity_provider.google.id]
  auto_redirect_to_identity = true
  session_duration          = var.admin_session_duration

  http_only_cookie_attribute = true
  same_site_cookie_attribute = "lax"

  policies = [{
    id         = cloudflare_zero_trust_access_policy.admins.id
    precedence = 1
  }]
}
