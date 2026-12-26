import { formatDate } from './submission';

/**
 * The last minute in which /apply accepts submissions. Change it here for the next event, and keep
 * the offset, so that no server or browser reads it in its own time zone.
 */
export const DEADLINE = '2026-12-31T23:59+09:00';

/** The minute of the deadline still counts, so this is the first moment that is too late */
export const CLOSES_AT = new Date(Date.parse(DEADLINE) + 60_000);

export const DEADLINE_LABEL = `${formatDate(DEADLINE)}（日本時間）`;

export function isClosed() {
	return Date.now() >= CLOSES_AT.getTime();
}
