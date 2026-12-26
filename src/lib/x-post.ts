import type { OwnSubmission } from './submission';

const HASHTAG = '力強くアウトプットする日';

/** X counts most characters of Japanese text as 2, and every link as 23 */
const MAX_WEIGHT = 280;
const LINK_WEIGHT = 23;

/** Never less than what X counts: it takes an emoji of several code points as one character */
function weigh(text: string) {
	let weight = 0;
	for (const character of text) {
		weight += /[\0-\u10FF\u2000-\u200D\u2010-\u201F\u2032-\u2037]/.test(character) ? 1 : 2;
	}
	return weight;
}

function shorten(text: string, maxWeight: number) {
	if (weigh(text) <= maxWeight) return text;
	let short = '';
	for (const { segment } of new Intl.Segmenter('ja').segment(text)) {
		if (weigh(`${short}${segment}…`) > maxWeight) break;
		short += segment;
	}
	return `${short}…`;
}

/** Opens X with the post filled in. X puts the link and the hashtag after the text. */
export function xPostUrl({ articleNumber, blogTitle, blogUrl }: OwnSubmission) {
	const heading = articleNumber ? `${articleNumber}記事目\n` : '';
	const rest = weigh(`${heading}  #${HASHTAG}`) + LINK_WEIGHT;
	const query = new URLSearchParams({
		text: heading + shorten(blogTitle, MAX_WEIGHT - rest),
		url: blogUrl,
		hashtags: HASHTAG
	});
	return `https://x.com/intent/post?${query.toString().replaceAll('+', '%20')}`;
}
