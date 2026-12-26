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
