import { createRemoteJWKSet, errors, jwtVerify } from 'jose';

type Env = App.Platform['env'];
type Area = 'member' | 'admin';
type AuthResult = { ok: true; user: App.Locals['user'] } | { ok: false; status: 401 | 403 | 503 };

const TEAM_DOMAIN = /^[a-z0-9-]+\.cloudflareaccess\.com$/;

// Kept between requests. jose fetches the keys again when they are old or a key is unknown.
let jwks: { teamDomain: string; getKey: ReturnType<typeof createRemoteJWKSet> } | undefined;

function getKeySet(teamDomain: string) {
	if (jwks?.teamDomain !== teamDomain) {
		const url = new URL(`https://${teamDomain}/cdn-cgi/access/certs`);
		jwks = { teamDomain, getKey: createRemoteJWKSet(url) };
	}
	return jwks.getKey;
}

function isAdmin(email: string, env: Env) {
	const admins = (env.ADMIN_EMAILS ?? '').split(',').map((admin) => admin.trim().toLowerCase());
	return admins.includes(email);
}

function authorize(email: string, area: Area, env: Env): AuthResult {
	const user = { email, isAdmin: isAdmin(email, env) };
	if (area === 'admin' && !user.isAdmin) return { ok: false, status: 403 };
	return { ok: true, user };
}

function devEmail(request: Request, env: Env) {
	// Vite replaces MODE at build time, so a production build does not contain this bypass
	if (import.meta.env.MODE !== 'development') return undefined;
	if (!['localhost', '127.0.0.1'].includes(new URL(request.url).hostname)) return undefined;
	return env.DEV_AUTH_EMAIL?.trim().toLowerCase();
}

/**
 * Identifies the user by the token that Cloudflare Access adds to the request. The token is
 * verified here as well, so a request that did not go through Access is refused.
 */
export async function authenticate(request: Request, env: Env, area: Area): Promise<AuthResult> {
	const bypass = devEmail(request, env);
	if (bypass) return authorize(bypass, area, env);

	const token = request.headers.get('cf-access-jwt-assertion');
	if (!token) return { ok: false, status: 401 };

	const teamDomain = env.ACCESS_TEAM_DOMAIN?.trim()
		.replace(/^https:\/\//, '')
		.replace(/\/$/, '');
	const audience = (area === 'admin' ? env.ACCESS_ADMIN_AUD : env.ACCESS_AUD)?.trim();
	if (!teamDomain || !TEAM_DOMAIN.test(teamDomain) || !audience) {
		console.error(`Cloudflare Access is not configured for the ${area} pages`);
		return { ok: false, status: 503 };
	}

	try {
		const { payload } = await jwtVerify(token, getKeySet(teamDomain), {
			algorithms: ['RS256'],
			issuer: `https://${teamDomain}`,
			audience,
			requiredClaims: ['exp', 'email']
		});
		// Service tokens have no email
		if (typeof payload.email !== 'string' || !payload.email) return { ok: false, status: 401 };
		return authorize(payload.email.trim().toLowerCase(), area, env);
	} catch (cause) {
		console.error(cause);
		return { ok: false, status: isKeyFetchError(cause) ? 503 : 401 };
	}
}

/** The keys could not be fetched, which says nothing about the token */
function isKeyFetchError(cause: unknown) {
	return (
		!(cause instanceof errors.JOSEError) ||
		cause.code === errors.JOSEError.code ||
		cause instanceof errors.JWKSTimeout
	);
}
