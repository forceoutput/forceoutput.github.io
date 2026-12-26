output "d1_database_id" {
  description = "ID of the D1 database."
  value       = cloudflare_d1_database.forceoutput.id
}

output "access_aud" {
  description = "Worker secret ACCESS_AUD."
  value       = cloudflare_zero_trust_access_application.members.aud
}

output "access_admin_aud" {
  description = "Worker secret ACCESS_ADMIN_AUD."
  value       = cloudflare_zero_trust_access_application.admin.aud
}

output "admin_emails" {
  description = "Worker secret ADMIN_EMAILS."
  value       = join(",", local.admin_emails)
}
