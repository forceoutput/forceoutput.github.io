import { loadOutputs } from '$lib/server/outputs';
import type { PageServerLoad } from './$types';

const APPS_SCRIPT_URL =
	'https://script.google.com/macros/s/AKfycbxNRATCtYRCcPlNcmbVUTGlseMdWJ28elkxhX2fuatAwra3Vjar9lSN8K3hkEr8d3bQ/exec';

// Submissions from /apply are listed on this page
export const load: PageServerLoad = ({ fetch, setHeaders, platform }) =>
	loadOutputs(APPS_SCRIPT_URL, fetch, setHeaders, platform?.env.DB);
