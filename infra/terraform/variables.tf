variable "account_id" {
  description = "ID of the Cloudflare account named forceoutput."
  type        = string

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.account_id))
    error_message = "account_id must be 32 lowercase hexadecimal characters."
  }
}

variable "hostname" {
  description = "Hostname of the site: <Worker name>.<workers.dev subdomain>.workers.dev."
  type        = string
  default     = "108.forceoutput.workers.dev"

  validation {
    condition     = can(regex("^[a-z0-9-]+(\\.[a-z0-9-]+)+$", var.hostname))
    error_message = "Write only the hostname, without https:// and without a path."
  }
}

variable "google_client_id" {
  description = "Client ID of the Google OAuth client."
  type        = string
}

variable "google_client_secret" {
  description = "Client secret of the Google OAuth client. Set it with TF_VAR_google_client_secret. It is stored in the state."
  type        = string
  sensitive   = true

  validation {
    condition     = length(var.google_client_secret) > 0
    error_message = "google_client_secret is empty. Set TF_VAR_google_client_secret."
  }
}

variable "admin_emails" {
  description = "Google addresses that can open /admin. Keep it the same as the Worker secret ADMIN_EMAILS."
  type        = set(string)

  validation {
    condition     = length(var.admin_emails) > 0 && alltrue([for email in var.admin_emails : can(regex("^[^@\\s,]+@[^@\\s,]+$", email))])
    error_message = "admin_emails needs at least one address, and every item must be a single email address."
  }
}

variable "blocked_emails" {
  description = "Addresses that cannot log in to /apply and /my. Sessions that already exist must be revoked by hand."
  type        = set(string)
  default     = []

  validation {
    condition     = alltrue([for email in var.blocked_emails : can(regex("^[^@\\s,]+@[^@\\s,]+$", email))])
    error_message = "Every item in blocked_emails must be a single email address."
  }
}

variable "member_session_duration" {
  description = "How long a login to /apply and /my lasts."
  type        = string
  default     = "24h"
}

variable "admin_session_duration" {
  description = "How long a login to /admin lasts."
  type        = string
  default     = "6h"
}
