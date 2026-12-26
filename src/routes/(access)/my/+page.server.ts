import { listByApplicant } from '$lib/server/submissions';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, platform, url }) => ({
	submitted: url.searchParams.has('submitted'),
	submissions: await listByApplicant(platform!.env.DB, locals.user.email)
});
