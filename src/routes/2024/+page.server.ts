import { loadOutputs } from '$lib/server/outputs';
import type { PageServerLoad } from './$types';

const APPS_SCRIPT_URL =
	'https://script.google.com/macros/s/AKfycbxf002I0leN8oUMiKt8TGTZzGtmQmbQLoaTr5-CCRcZA_ngq0VINFjyydrpe0AC6Ave/exec';

export const load: PageServerLoad = ({ fetch, setHeaders }) =>
	loadOutputs(APPS_SCRIPT_URL, fetch, setHeaders);
