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

To keep the values in 1Password instead of `.dev.vars`, see [docs/1password.md](docs/1password.md) (Japanese).

`pnpm dev:worker` leaves a development build in `.svelte-kit`. Run `pnpm build` before you deploy by hand.

### Deadline

`/apply` closes after `DEADLINE` in `src/lib/deadline.ts`, which is in Japan time. Change it for the next event. `/my` and `/admin` stay open. `pnpm test` checks the boundary.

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

`event` is `webhook.test` for a test notification. The applicant's email address is never sent. `blogTitle` and `blogUrl` come from the applicant, so escape them before you show them. Admins can add request headers to a webhook, such as `Authorization`; their values are not shown again. A webhook is tried once, and the page shows the last result and the last failure.

## Pages by year

| Path    | Outputs                                                     |
| ------- | ----------------------------------------------------------- |
| `/`     | 2026: approved submissions in D1, the form opened that year |
| `/2025` | The 2025 spreadsheet, through Apps Script                   |
| `/2024` | The 2024 spreadsheet, through Apps Script                   |

## The 2026 page

It is written the way pages were around 2000: HTML 4.01 Transitional, CSS 2 and no JavaScript. `src/routes/+server.ts` returns it as is, because SvelteKit wraps its own pages in HTML5. There is no viewport meta tag, on purpose.

`pnpm lint:2026` checks this, and both `pnpm lint` and `pnpm build` run it first:

- The oxlint plugin in `tools/lint-2026` compares every `css` template with a list of what CSS 2.1 has, including which values may be negative. `text-shadow` is the one addition, from CSS 2 (1998). CSS anywhere else is an error.
- The tests in the same folder render the page with sample posts and validate it against the HTML 4.01 Transitional DTD. `<marquee scrollamount>` is the one exception, declared in `html401.js`.

The goal is 108 posts. The page also counts output power (OP), apart from the number of posts. An approved post is worth 1 OP, or 0.1 OP when its applicant declared that AI generated 80% or more of the text (`mostly_ai`, migration `0004`). Without that migration, every post is worth 1 OP. The page never says which posts were declared. A marquee celebrates 108 posts (煩悩撃滅), and another one 108 OP (真・煩悩撃滅). The number that reached 108, posts or OP, turns into a rainbow, and so do the beads at 108 posts.

The access counter is an image, `/cgi-bin/counter.cgi`, that is never cached. It needs migration `0002`; without it, the counter shows dashes.

`tools/art-2026/draw.py` draws all images in `static/2026`, including the letters in them, and uses no outside fonts. The only outside picture is the photo from the [page of the event on 2023-08-11](https://forceoutput.connpass.com/event/290439/): `chairs.jpg`, and `chairs-small.jpg` cropped to the chairs.

`tools/lint-2026/dtd` holds unchanged copies of the DTD, entity sets and SGML declaration from <https://www.w3.org/TR/html401/> (Copyright © W3C; the entity sets are also © ISO 1986, see the notice in each file). The W3C software notice and the copyright line are in [`tools/lint-2026/dtd/LICENSE`](tools/lint-2026/dtd/LICENSE).
