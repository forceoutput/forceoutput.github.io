# Local development with 1Password: secret references only, because this repository is public.
# Needs APP_ENV=dev and no .dev.vars file. See docs/1password.md.
#   APP_ENV=dev op run --env-file=.env.tpl -- pnpm dev
DEV_AUTH_EMAIL="op://$APP_ENV/forceoutput/DEV_AUTH_EMAIL"
ADMIN_EMAILS="op://$APP_ENV/forceoutput/ADMIN_EMAILS"
# Lets wrangler (also under `pnpm dev`) read the two variables above from the environment
CLOUDFLARE_INCLUDE_PROCESS_ENV=true
