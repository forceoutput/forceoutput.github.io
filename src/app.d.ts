import type { D1Database, ExecutionContext, RateLimit } from '@cloudflare/workers-types';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			/** Set by `hooks.server.ts` for every route in the `(access)` group, and only there. */
			user: { email: string; isAdmin: boolean };
		}
		// interface PageData {}
		// interface PageState {}
		interface Platform {
			ctx: ExecutionContext;
			env: {
				DB: D1Database;
				COUNTER_LIMIT?: RateLimit;
				/** `<team>.cloudflareaccess.com` */
				ACCESS_TEAM_DOMAIN?: string;
				/** AUD tag of the Access application for /apply and /my */
				ACCESS_AUD?: string;
				/** AUD tag of the Access application for /admin */
				ACCESS_ADMIN_AUD?: string;
				/** Comma-separated */
				ADMIN_EMAILS?: string;
				/** Local development only, see `.dev.vars.example` */
				DEV_AUTH_EMAIL?: string;
			};
		}
	}
}

export {};
