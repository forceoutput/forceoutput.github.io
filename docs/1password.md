# 1Password でシークレットを渡す

値は 1Password に置き、リポジトリには参照（`op://…`）だけを書いたファイルを置きます。[`op run`](https://developer.1password.com/docs/cli/reference/commands/run/) が参照を値に置き換え、環境変数としてコマンドに渡します。

1Password は使わなくても構いません。今までどおり `.dev.vars`、`terraform.tfvars`、`read -rs` でも動きます。

## 準備

[1Password CLI](https://developer.1password.com/docs/cli/get-started/) を入れ、デスクトップアプリとの連携を有効にします。次に、保管庫 `dev` と `prod` を作り、それぞれにアイテム `forceoutput` を 1 つ作ります。**フィールド名は下の表のとおりにします**（セクションには入れません）。

### `dev` 保管庫（[`.env.tpl`](../.env.tpl)）

| フィールド       | 値                                                          |
| ---------------- | ----------------------------------------------------------- |
| `DEV_AUTH_EMAIL` | localhost でログイン扱いにするアドレス                      |
| `ADMIN_EMAILS`   | カンマ区切り。`/admin` を開くには `DEV_AUTH_EMAIL` を含める |

### `prod` 保管庫（[`infra/terraform/.env.prod.tpl`](../infra/terraform/.env.prod.tpl) と下のコマンド）

番号は [Terraform の導入手順](../infra/terraform/README.md#導入手順)の手順です。

| フィールド                    | 値                                                                               |
| ----------------------------- | -------------------------------------------------------------------------------- |
| `AWS_ACCESS_KEY_ID`           | state 用 R2 トークンの Access Key ID（手順 2）                                   |
| `AWS_SECRET_ACCESS_KEY`       | 同じく Secret Access Key（手順 2）                                               |
| `CLOUDFLARE_API_TOKEN`        | Terraform 用の API トークン（手順 3）                                            |
| `CLOUDFLARE_ACCOUNT_ID`       | `forceoutput` アカウントの ID。Terraform と wrangler で使います                  |
| `TF_VAR_google_client_id`     | Google の OAuth クライアント ID（手順 4）                                        |
| `TF_VAR_google_client_secret` | 同じくクライアントシークレット（手順 4）                                         |
| `TF_VAR_admin_emails`         | 本番の管理者。`["a@example.com", "b@example.com"]` の形で、半角の `"` を使います |
| `TF_VAR_blocked_emails`       | 申請させない人。同じ形で、いなければ `[]`                                        |
| `ACCESS_TEAM_DOMAIN`          | `<team>.cloudflareaccess.com`                                                    |

Worker の `ACCESS_AUD`、`ACCESS_ADMIN_AUD`、`ADMIN_EMAILS` は `terraform output` から登録するので、フィールドは不要です。D1 は wrangler が名前で見つけるので、ID も不要です。

## ローカル開発（`dev`）

**`.dev.vars` があると、環境変数は読まれません。** 先に消すか、別の名前にしてください。

PowerShell:

```powershell
$env:APP_ENV = "dev"
pnpm db:migrate:local
op run --env-file=.env.tpl -- pnpm dev          # または pnpm dev:worker
```

Git Bash:

```bash
pnpm db:migrate:local
APP_ENV=dev op run --env-file=.env.tpl -- pnpm dev   # または pnpm dev:worker
```

`.env.tpl` は `CLOUDFLARE_INCLUDE_PROCESS_ENV=true` も設定します。このとき wrangler は、[シェルの環境変数をすべて](https://developers.cloudflare.com/workers/development-testing/environment-variables/)ローカルの Worker に渡します。

## Terraform（`prod`）

`backend.hcl` は鍵を含まないので、今までどおり `backend.hcl.example` から作ります。`terraform.tfvars` は不要です。**残っていると 1Password の値より優先される**ので、値を 1Password に移したら消してください。

PowerShell と Git Bash で同じです。

```bash
cd infra/terraform
op run --env-file=.env.prod.tpl -- terraform init -backend-config=backend.hcl
op run --env-file=.env.prod.tpl -- terraform plan -out=forceoutput.tfplan
op run --env-file=.env.prod.tpl -- terraform apply forceoutput.tfplan
rm forceoutput.tfplan
```

`op run` は出力に含まれる値を伏せますが、すべての個人情報が伏せられるわけではありません。plan の出力は貼らないでください。

## Worker のシークレット（`prod`）

[導入手順の 7](../infra/terraform/README.md#7-テーブルを作りworker-のシークレットを登録する) のうち、シークレット登録の代わりです（テーブルの作成はそのままです）。値はパイプで渡すので、ファイルにもシェルの履歴にも残りません。値が取れなかったときは、空のシークレットで上書きしないように何も登録しません。`terraform output` の `--no-masking` は外さないでください。伏せ字がそのまま登録されることがあります。

シェルに `CLOUDFLARE_API_TOKEN` があると wrangler がそれを使い、権限が足りずに失敗します。先に外してください。

PowerShell:

```powershell
cd infra/terraform
Remove-Item Env:CLOUDFLARE_API_TOKEN -ErrorAction SilentlyContinue
$env:CLOUDFLARE_ACCOUNT_ID = op read "op://prod/forceoutput/CLOUDFLARE_ACCOUNT_ID"
pnpm exec wrangler login

function Set-WorkerSecret($name, $value) {
  if ($value) { $value | pnpm exec wrangler secret put $name --name 108 }
  else { Write-Error "${name}: 値が取れません" }
}
Set-WorkerSecret ACCESS_AUD (op run --env-file=.env.prod.tpl --no-masking -- terraform output -raw access_aud)
Set-WorkerSecret ACCESS_ADMIN_AUD (op run --env-file=.env.prod.tpl --no-masking -- terraform output -raw access_admin_aud)
Set-WorkerSecret ADMIN_EMAILS (op run --env-file=.env.prod.tpl --no-masking -- terraform output -raw admin_emails)
Set-WorkerSecret ACCESS_TEAM_DOMAIN (op read "op://prod/forceoutput/ACCESS_TEAM_DOMAIN")
```

Git Bash:

```bash
cd infra/terraform
unset CLOUDFLARE_API_TOKEN
export CLOUDFLARE_ACCOUNT_ID="$(op read "op://prod/forceoutput/CLOUDFLARE_ACCOUNT_ID")"
pnpm exec wrangler login

# 使い方: put <シークレット名> <値を出力するコマンド...>
put() {
  local value
  value="$("${@:2}")" && [ -n "$value" ] || { echo "$1: 値が取れません" >&2; return 1; }
  printf %s "$value" | pnpm exec wrangler secret put "$1" --name 108
}
put ACCESS_AUD op run --env-file=.env.prod.tpl --no-masking -- terraform output -raw access_aud
put ACCESS_ADMIN_AUD op run --env-file=.env.prod.tpl --no-masking -- terraform output -raw access_admin_aud
put ADMIN_EMAILS op run --env-file=.env.prod.tpl --no-masking -- terraform output -raw admin_emails
put ACCESS_TEAM_DOMAIN op read "op://prod/forceoutput/ACCESS_TEAM_DOMAIN"
```
