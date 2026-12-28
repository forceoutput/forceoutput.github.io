# Terraform and its R2 state with 1Password: secret references only, because this repository is
# public. There is only production, so the vault is fixed. See ../../docs/1password.md.
#   op run --env-file=.env.prod.tpl -- terraform plan

# R2 API token for the state bucket
AWS_ACCESS_KEY_ID="op://prod/forceoutput/AWS_ACCESS_KEY_ID"
AWS_SECRET_ACCESS_KEY="op://prod/forceoutput/AWS_SECRET_ACCESS_KEY"

CLOUDFLARE_API_TOKEN="op://prod/forceoutput/CLOUDFLARE_API_TOKEN"

# A terraform.tfvars file overrides these
TF_VAR_account_id="op://prod/forceoutput/CLOUDFLARE_ACCOUNT_ID"
TF_VAR_google_client_id="op://prod/forceoutput/TF_VAR_google_client_id"
TF_VAR_google_client_secret="op://prod/forceoutput/TF_VAR_google_client_secret"
TF_VAR_admin_emails="op://prod/forceoutput/TF_VAR_admin_emails"
TF_VAR_blocked_emails="op://prod/forceoutput/TF_VAR_blocked_emails"
