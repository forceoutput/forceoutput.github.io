# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```bash
# create a new project in the current directory
npx sv create

# create a new project in my-app
npx sv create my-app
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```bash
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```bash
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

## Submission form

`/apply` and `/my` need a Cloudflare Access login, and `/admin` is only for the addresses in `ADMIN_EMAILS`. Submissions are stored in D1, and approved ones are listed on `/`.

To try it on your machine:

```bash
cp .dev.vars.example .dev.vars # signs you in without Cloudflare Access, on localhost only
pnpm db:migrate:local
pnpm dev        # Vite
pnpm dev:worker # or a development build in wrangler dev
```

`pnpm dev:worker` leaves a development build in `.svelte-kit`. Run `pnpm build` before you deploy by hand.

### Webhooks

Admins register webhooks at `/admin/webhooks`, and every new submission is sent to all of them. Slack and Discord get a message, and any other `https` URL gets this JSON:

```json
{
	"event": "submission.created",
	"blogTitle": "Title of the post",
	"blogUrl": "https://blog.example.com/post",
	"submittedAt": "2026-12-26T12:34:56.789Z",
	"adminUrl": "https://108.forceoutput.workers.dev/admin"
}
```

`event` is `webhook.test` for a test notification. The applicant's email address is never sent. `blogTitle` and `blogUrl` come from the applicant, so escape them before you show them. A webhook is tried once, and the page shows the last result and the last failure.
