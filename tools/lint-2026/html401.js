import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const NSGMLS = createRequire(import.meta.url).resolve('@scaly/opensp/dist/nsgmls/nsgmls.js');
const DTD_FOLDER = fileURLToPath(new URL('./dtd/', import.meta.url));

// nsgmls wants the underscore as a character reference
const SGML_DECLARATION = readFileSync(join(DTD_FOLDER, 'HTML4.decl'), 'utf8').replaceAll(
	'".-_:"',
	'".-&#95;:"'
);

const PUBLIC_ID = '<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN"';
const DOCTYPE = `${PUBLIC_ID} "http://www.w3.org/TR/html4/loose.dtd">`;

/**
 * Validates a page against the HTML 4.01 Transitional DTD of the W3C
 * @param {string} page
 * @returns {string[]} one message per error
 */
export function checkHtml(page) {
	if (!page.startsWith(DOCTYPE)) return [`The page has to start with ${DOCTYPE}`];
	const folder = mkdtempSync(join(tmpdir(), 'html401-'));
	try {
		// nsgmls looks for the DTD next to the page
		cpSync(DTD_FOLDER, folder, { recursive: true });
		const file = join(folder, 'page.html');
		writeFileSync(file, SGML_DECLARATION + page.replace(DOCTYPE, `${PUBLIC_ID} "loose.dtd">`));
		const { status, stdout, stderr, error } = spawnSync(process.execPath, [NSGMLS, '-s', file], {
			encoding: 'utf8'
		});
		if (error) throw error;
		const messages = `${stdout}${stderr}`.split(/\r?\n/).filter(Boolean);
		if (status !== 0 && messages.length === 0) messages.push(`nsgmls ended with ${status}`);
		return messages;
	} finally {
		rmSync(folder, { recursive: true });
	}
}
