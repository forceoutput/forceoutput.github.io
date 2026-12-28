# Terraform（Cloudflare Access と D1）

`/apply`・`/my`・`/admin` のログイン（Cloudflare Access）と、申請を保存する D1 データベースを管理します。サイトの URL は <https://108.forceoutput.workers.dev> です（Worker の名前が `108`、`workers.dev` のサブドメインが `forceoutput`）。

**対象は `forceoutput` という名前の Cloudflare アカウントだけです。** アカウント ID、R2 バケット、API トークン、`workers.dev` のサブドメインは、すべてこのアカウントのものを使います。複数のアカウントが見える人は、ダッシュボードで `forceoutput` に切り替えてから作業してください。

| もの                                                                         | 管理する場所                                         |
| ---------------------------------------------------------------------------- | ---------------------------------------------------- |
| D1 データベース `forceoutput`、Google ログイン、Access のアプリとポリシー    | Terraform（ここ）                                    |
| コードのデプロイ                                                             | Workers Builds（`forceoutput` アカウントで接続する） |
| D1 のテーブル                                                                | wrangler（`migrations/`）                            |
| Worker のシークレット 4 つ                                                   | 手動（手順 7）                                       |
| Zero Trust の組織とシートの失効、Google の OAuth クライアント、state 用の R2 | 手動（手順 1〜4）                                    |

- **Worker のシークレットを手動にする理由:** このプロバイダーには、シークレットだけを登録するリソースがありません。Terraform で扱うには Worker 本体も管理することになり、Workers Builds のデプロイとぶつかります。
- **Zero Trust の組織を手動にする理由:** アカウント全体の設定で、チームドメインもここに含まれます。誤って変えるとログインが止まります。API トークンにも、より広い権限が必要になります。

## 公開リポジトリでの注意

- `terraform.tfvars`、`backend.hcl`、state、plan ファイルはコミットしません（`.gitignore` 済み）。
- **plan の出力にはアカウント ID と管理者のメールアドレスが出ます。** PR やコメントに貼らないでください。
- **Google のクライアントシークレットは state に平文で入ります。** 環境変数で渡しても同じです。state のバケットは公開せず、R2 のトークンはこの作業をする人だけが持ちます。

## 導入手順

コマンドは bash（Git Bash、WSL、macOS）用です。Terraform は 1.11 以上が必要です（確認は 1.17.3）。PR #1 がデプロイ済みで、<https://108.forceoutput.workers.dev> が開ける状態から始め、申請フォーム（PR #2）をマージする前に終えます。

### 1. Zero Trust を有効にする（手動）

1. `forceoutput` アカウントで Zero Trust を開き、チーム名とプラン（Free は 50 ユーザーまで）を決めます。
2. チームドメイン `<team>.cloudflareaccess.com` を控えます（Zero Trust → Settings）。
3. **シートの失効を有効にします。** Zero Trust → Settings → Admin controls → **Remove inactive users from seats** を最短の **1 か月**にします。

Google アカウントがあれば誰でもログインでき、1 人が 1 シートを使います。50 シートが埋まると、新しい人はログインできません。既定ではシートは自動で空かないため、3 を必ず設定してください。外れた人も、ログインし直せばまたシートを使えます。それでも、1 か月以内に使い捨てアカウントで埋められることは防げないので、募集中は[残りを確認](#10-募集中はシートの残りを見る)します。

### 2. state 用の R2 を用意する（手動）

1. `forceoutput` アカウントで R2 を有効にし、state 専用のバケットを作ります。公開アクセス（`r2.dev` やカスタムドメイン）は付けません。
2. R2 → API Tokens → Manage で Account API token を作ります。権限は **Object Read & Write**、対象は **このバケットだけ**にします。
3. Access Key ID と Secret Access Key を控えます。

### 3. Cloudflare の API トークンを作る（手動）

`forceoutput` アカウントの Manage account → Settings → Access management → **Account API tokens** で作ります。このトークンは、そのアカウントでしか使えません。作成には Super Administrator などの権限が必要です。My Profile の API トークンで代用する場合は、Account Resources を `forceoutput` だけに絞ります。

必要な権限は次の 3 つです。

| 権限（Account）                     | 用途             |
| ----------------------------------- | ---------------- |
| **D1 Edit**                         | データベース     |
| **Access: Apps and Policies Edit**  | アプリとポリシー |
| **Access: Identity Providers Edit** | Google ログイン  |

API のドキュメントでは、`Edit` は `Write` と書かれています。

### 4. Google の OAuth クライアントを作る（手動）

[公式手順](https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/google/)の Google Cloud 側だけを行います。Cloudflare 側は Terraform が作ります。

- 種類は Web application、対象は External
- 承認済みの JavaScript 生成元: `https://<team>.cloudflareaccess.com`
- 承認済みのリダイレクト URI: `https://<team>.cloudflareaccess.com/cdn-cgi/access/callback`
- 公開ステータスは「本番環境」。「テスト」のままだと、登録したテストユーザーしかログインできません。

### 5. 値を設定して init する

値を 1Password に置く場合は、この手順の代わりに [1Password でシークレットを渡す](../../docs/1password.md)を使います。

```bash
cd infra/terraform
cp backend.hcl.example backend.hcl           # バケット名と、アカウント ID 入りのエンドポイント
cp terraform.tfvars.example terraform.tfvars # アカウント ID、クライアント ID、管理者

# 入力した値は画面にも履歴にも残りません
read -rs AWS_ACCESS_KEY_ID && export AWS_ACCESS_KEY_ID                       # 手順 2
read -rs AWS_SECRET_ACCESS_KEY && export AWS_SECRET_ACCESS_KEY               # 手順 2
read -rs CLOUDFLARE_API_TOKEN && export CLOUDFLARE_API_TOKEN                 # 手順 3
read -rs TF_VAR_google_client_secret && export TF_VAR_google_client_secret   # 手順 4

terraform init -backend-config=backend.hcl
```

ログインの有効期間は `terraform.tfvars` で変えられます。

| 変数                      | 既定  | 選び方                                                              |
| ------------------------- | ----- | ------------------------------------------------------------------- |
| `member_session_duration` | `24h` | 短くすると、`/apply` の入力中に期限が切れて内容を失いやすくなります |
| `admin_session_duration`  | `6h`  | 承認の権限があるので短めにしています                                |

### 6. plan を確認して apply する

`forceoutput` という D1、Google ログイン、`/apply` などの Access アプリがすでにあるなら、先に[取り込み](#すでに-access-や-d1-があるとき)をします。

```bash
terraform plan -out=forceoutput.tfplan
```

初回は `6 to add, 0 to change, 0 to destroy` になります（D1 1、Google ログイン 1、ポリシー 2、アプリ 2）。**`destroy` や `replace` が出たら apply しないでください。** 問題がなければ適用します。

```bash
terraform apply forceoutput.tfplan
rm forceoutput.tfplan
terraform plan   # No changes になることを確認
```

### 7. テーブルを作り、Worker のシークレットを登録する

wrangler も `CLOUDFLARE_API_TOKEN` を読みます。Terraform 用のトークンには Worker の権限がないので、先に外します。

```bash
unset CLOUDFLARE_API_TOKEN
export CLOUDFLARE_ACCOUNT_ID=<forceoutput のアカウント ID>
pnpm exec wrangler login

# テーブル（申請フォームの最新のコミットを含むブランチで実行する）
(cd ../.. && pnpm exec wrangler d1 migrations apply DB --remote)

# シークレット（infra/terraform から。Worker の名前は 108）
terraform output -raw access_aud       | pnpm exec wrangler secret put ACCESS_AUD --name 108
terraform output -raw access_admin_aud | pnpm exec wrangler secret put ACCESS_ADMIN_AUD --name 108
terraform output -raw admin_emails     | pnpm exec wrangler secret put ADMIN_EMAILS --name 108
pnpm exec wrangler secret put ACCESS_TEAM_DOMAIN --name 108   # <team>.cloudflareaccess.com を入力
```

### 8. 申請フォームをマージする

1. Workers Builds の API トークンに **D1 Edit** を足します（My Profile → API Tokens）。足さないとデプロイが失敗する見込みです。
2. Workers & Pages → `108` → Settings → Domains & Routes で **Version URLs を Disable** にします。`<version>-108.forceoutput.workers.dev` の URL は Access の対象外で、本番の D1 につながるためです。
3. PR #2 をマージします。Workers Builds がデプロイします。
4. デプロイ後も Version URLs が Disable のままか確認します。

### 9. 管理者が先にログインし、本番で確認する

**参加者に案内する前に、管理者全員が `/admin` に一度ログインします。** 先にシートを確保するためです。1 か月以上使わないとシートが外れるので、イベントの前にもう一度ログインしてください。

- シークレットウィンドウで `/` と `/2024` がログインなしで開く
- `/apply`・`/my`・`/admin` と `/apply/__data.json` が、ログインなしでは `<team>.cloudflareaccess.com` に転送される
- 管理者でないアカウントでは `/admin` が開けない
- 申請 → `/my` で承認待ち → `/admin` で承認 → 60 秒ほどで `/` に載る

### 10. 募集中はシートの残りを見る

使用数と残りは、Zero Trust の Cloudflare One overview に出ます。少なくなったら Team & Resources → Users で不要なユーザーを選び、Action → **Remove users** で空けます。Revoke ではセッションが切れるだけで、シートは空きません。

## Access が守る範囲

Access のパスは、そのパス自体と配下すべてに効きます。クエリは見ません（[公式](https://developers.cloudflare.com/cloudflare-one/access-controls/policies/app-paths/)）。

| リクエスト                                              | 対象                                                                                               |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `/apply`、`/my`、`/admin`（GET も POST も）             | ○                                                                                                  |
| `/apply/__data.json` など、SvelteKit のデータ取得       | ○ 配下                                                                                             |
| `/admin?/approve` など、フォームの送信                  | ○ クエリは無関係                                                                                   |
| `/`、`/2024`、`/_app/*`                                 | 対象外（公開）                                                                                     |
| `/%61pply` のような別表記                               | Access が効かない可能性があります。その場合も Worker がトークンを確認し、なければ 401 で拒否します |
| Version URLs（`<version>-108.forceoutput.workers.dev`） | 対象外。手順 8 で無効にします                                                                      |

`/apply` などの下ではない場所にログインが必要なページを足すときは、`access.tf` の `destinations` にも足します。

## 変更するとき

`.tf` は PR で変更し、手元で plan を確認してから apply します。CI からは実行しません。

- **管理者の追加・削除:** `terraform.tfvars` の `admin_emails` を変えて apply し、手順 7 の `ADMIN_EMAILS` も登録し直します。追加は両方がそろうと使えます。削除は `ADMIN_EMAILS` を変えた時点で、ログイン済みの人にも効きます。
- **Google のシークレットの更新:** `TF_VAR_google_client_secret` を新しい値にして apply します。
- **`terraform.tfvars` の保管:** Git に入らないので、パスワードマネージャーなどに控えます。

### state とロック

- ロックは S3 バックエンドの `use_lockfile` を使います。`forceoutput/terraform.tfstate.tflock` を条件付き書き込み（`If-None-Match: *`）で作る方式で、[R2 も対応しています](https://developers.cloudflare.com/r2/api/s3/api/)。DynamoDB は不要です。HashiCorp は AWS 以外の S3 互換サービスを保証していません。
- 異常終了でロックが残ったら、ほかに実行中の人がいないことを確かめて `terraform force-unlock <Lock ID>` を実行します。
- **R2 にはバージョニングがなく、前の state には戻せません。** 変更の前に控えを取ります。控えにもシークレットが入ります。

  ```bash
  terraform state pull > backup-$(date +%Y%m%d%H%M).tfstate
  ```

## 申請を止めるとき

**ログイン済みの人は、Access の設定を変えただけでは止まりません。** セッション（参加者 24 時間、管理者 6 時間）が残るためです。

### すぐ全部止める

Worker のシークレットを消します。Worker が 503 を返すので、ログイン済みの人にも効きます。公開の一覧はそのまま表示されます。Terraform は使いません。

```bash
unset CLOUDFLARE_API_TOKEN
export CLOUDFLARE_ACCOUNT_ID=<forceoutput のアカウント ID>
pnpm exec wrangler secret delete ACCESS_AUD --name 108         # /apply と /my
pnpm exec wrangler secret delete ACCESS_ADMIN_AUD --name 108   # /admin も止めるとき
```

手順 8 で Version URLs を無効にしていないと、古いバージョンの URL が消す前のシークレットで動き続ける可能性があります。再開するときは、手順 7 の `ACCESS_AUD` と `ACCESS_ADMIN_AUD` を登録し直します。

### 1 人だけ止める

1. `terraform.tfvars` の `blocked_emails` にアドレスを足して apply します。
2. Zero Trust → Team & Resources → Users でその人を選び、Action → **Revoke** でセッションを取り消します。

1 だけでは今のセッションが残り、2 だけではもう一度ログインできます。ダッシュボードでポリシーを直接変えると、次の apply で元に戻ります。

### 全員のセッションを取り消す

Zero Trust → Access controls → Applications → 対象のアプリ → Edit → **Revoke existing tokens** です（または `pnpm exec cf zero-trust access applications revoke-tokens <APP_ID>`）。ポリシーが許可している人は、もう一度ログインできます。

## 戻すとき

- **Terraform の設定を戻す:** `.tf` の変更を revert し、plan を確認して apply します。
- **申請フォームを戻す:** PR #2 のマージコミットを revert します。急ぐ場合は Workers の Deployments で前のバージョンに戻します。Access と D1 はそのままで構わず、申請データも残ります。
- **Access を消す:** 先に上の手順で両方のシークレットを消してから、`terraform destroy -target=cloudflare_zero_trust_access_application.members -target=cloudflare_zero_trust_access_application.admin` を実行します。作り直すと AUD が変わるので、手順 7 のシークレットを登録し直します。
- **D1 は消えないようにしてあります**（`prevent_destroy`）。そのため `terraform destroy` 全体はエラーで止まります。D1 を残してほかをすべて消すなら、先に `terraform state rm cloudflare_d1_database.forceoutput` で管理から外します。

## すでに Access や D1 があるとき

apply すると、D1 は同じ名前があるため失敗し、Access は二重にできる可能性があります。先に state へ取り込みます。たとえば、Terraform より先に申請フォームをデプロイすると、wrangler が D1 を自動で作ります。

```bash
A=<forceoutput のアカウント ID>
terraform import cloudflare_d1_database.forceoutput "$A/<database_id>"
terraform import cloudflare_zero_trust_access_identity_provider.google "accounts/$A/<identity_provider_id>"
terraform import cloudflare_zero_trust_access_policy.members "$A/<policy_id>"
terraform import cloudflare_zero_trust_access_policy.admins "$A/<policy_id>"
terraform import cloudflare_zero_trust_access_application.members "accounts/$A/<app_id>"
terraform import cloudflare_zero_trust_access_application.admin "accounts/$A/<app_id>"
```

- 存在するものだけを取り込みます。ID はダッシュボードか、`pnpm exec cf d1 list`、`pnpm exec cf zero-trust identity-providers list`、`pnpm exec cf zero-trust access policies list`、`pnpm exec cf zero-trust access applications list` で確認できます。
- 取り込んだあとの plan で、**D1 に `replace` が出ないこと**を確認します。Google ログインはシークレットを読み戻せないため、`update in-place` が出ます。
- Access アプリは取り込むと AUD が変わりません。まだ誰も使っていなければ、ダッシュボードで消して Terraform に作らせるほうが簡単です。
