import type { LayoutServerLoad } from './$types';

// Plain links and forms: when the login has expired, Cloudflare Access redirects to its login
// page, which works for a page load but not for a request made by the SvelteKit router.
export const csr = false;

export const load: LayoutServerLoad = ({ locals }) => ({ user: locals.user });
