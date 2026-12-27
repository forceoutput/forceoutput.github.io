import { html, type Markup } from './markup';
import { STYLE } from './style';

export type Post = {
	name: string;
	profileUrl: string;
	blogTitle: string;
	blogUrl: string;
	/** ISO 8601 */
	listedAt: string;
};

export type Approved = {
	posts: Post[];
	/** The output power (OP) of all posts together, in tenths of an OP */
	powerTenths: number;
};

const SITE_URL = 'https://108.forceoutput.workers.dev/';
const EVENT_URL = 'https://forceoutput.connpass.com/event/411700/';
/** The event of 2023-08-11, where the photo comes from */
const PHOTO_URL = 'https://forceoutput.connpass.com/event/290439/';
const TAG_URL = `https://x.com/hashtag/${encodeURIComponent('力強くアウトプットする日')}`;
const SHARE_URL = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`#力強くアウトプットする日\n${SITE_URL}`)}`;

/** The number of posts to reach. As much OP is celebrated more. */
const GOAL = 108;
const BEADS_PER_ROW = 27;
const NEW_POSTS = 5;
const HISTORY_DAYS = 7;

/** Keep in step with RAINBOW in tools/art-2026/draw.py, which draws a bead in each colour */
const RAINBOW = ['#ff3200', '#ff9600', '#ffe100', '#6cd500', '#00c1ff', '#4d8dff', '#b478ff'];

const dayFormat = new Intl.DateTimeFormat('ja-JP', {
	month: '2-digit',
	day: '2-digit',
	timeZone: 'Asia/Tokyo'
});
const timeFormat = new Intl.DateTimeFormat('ja-JP', {
	dateStyle: 'medium',
	timeStyle: 'short',
	timeZone: 'Asia/Tokyo'
});

/** Lets a long run of Latin letters, such as a URL, wrap at a zero-width space */
function wrappable(text: string) {
	return text.replace(/[!-~]{20}(?=[!-~])/g, '$&\u200b');
}

function menuItem(label: string, url: string, className?: string) {
	return html`<td width="106"><a href="${url}" class="${className ?? 'item'}">${label}</a></td>`;
}

/** 1234 -> "123.4", 1230 -> "123" */
function formatPower(tenths: number) {
	const rest = tenths % 10;
	return `${(tenths - rest) / 10}${rest ? `.${rest}` : ''}`;
}

/** One bead for every post. All of them turn into a rainbow at the goal. */
function beads(count: number) {
	return Array.from({ length: GOAL }, (_, index) => {
		const lit = count >= GOAL ? `rainbow-${index % RAINBOW.length}` : 'on';
		const name = index < count ? lit : 'off';
		const end = (index + 1) % BEADS_PER_ROW === 0 ? html`<br>` : undefined;
		return html`<img src="/2026/bead-${name}.gif" width="18" height="18" alt="">${end}`;
	});
}

/** One colour for every letter. A step of 2 gives even a short text distant colours. */
function rainbow(text: string, step = 1) {
	return [...text].map(
		(char, index) => html`<font color="${RAINBOW[(index * step) % RAINBOW.length]}">${char}</font>`
	);
}

/** MARQUEE is not in HTML 4.01. tools/lint-2026/html401.js allows it, with this attribute only. */
function victory(words: string) {
	return html`<p id="victory"><marquee scrollamount="8">${rainbow(words)}</marquee></p>`;
}

/** A number of the meter, in a rainbow once it has reached the goal */
function meterCount(text: string, reached: boolean) {
	return reached ? html`<b class="rainbow">${rainbow(text, 2)}</b>` : html`<b>${text}</b>`;
}

function meter({ posts, powerTenths }: Approved) {
	const count = posts.length;
	const left = GOAL - count;
	const reachedPosts = count >= GOAL;
	const reachedPower = powerTenths >= GOAL * 10;
	const words = reachedPower ? '真・煩悩撃滅' : reachedPosts ? '煩悩撃滅' : undefined;
	return html`
<h2>煩悩メーター</h2>
<div class="box" id="beads">
<table width="100%" border="0" cellspacing="0" cellpadding="0" summary=""><tr>
<td>アウトプットパワー<br>${meterCount(formatPower(powerTenths), reachedPower)} OP / ${GOAL} OP<br>人間の力による真のアウトプットパワーが煩悩を吹き飛ばす<br><span class="note">※投稿者の主観で、文章生成の8割以上が AI によるものと思った場合の OP は 0.1 で換算されます。</span></td>
<td class="count" width="170" valign="top">記事数<br>${meterCount(String(count), reachedPosts)} 記事 / ${GOAL} 記事</td>
</tr></table>
<p>${beads(count)}</p>
${words && victory(words)}
${left > 0 ? html`<p>煩悩は残り ${left} 個です。</p>` : html`<p>${GOAL} 記事を達成しました。</p>`}
<p class="note">1 記事で 1 OP です。文章生成の8割以上が AI によるものと自己申告した記事は 0.1 OP です。</p>
</div>`;
}

function postRow(post: Post, index: number, posts: Post[]) {
	const isNew = index >= posts.length - NEW_POSTS;
	return html`
<tr class="${index % 2 ? 'even' : 'odd'}">
<td class="number">${index + 1}</td>
<td class="title"><a href="${post.blogUrl}" target="_blank">${wrappable(post.blogTitle)}</a>${isNew ? html` <img src="/2026/new.gif" width="27" height="11" alt="NEW">` : undefined}</td>
<td><a href="${post.profileUrl}" target="_blank">${wrappable(post.name)}</a></td>
</tr>`;
}

function postList(posts: Post[]) {
	if (posts.length === 0) {
		return html`
<div class="box center">
<p><img src="/2026/empty.gif" width="240" height="44" alt="NO POSTS YET"></p>
<p>まだ記事がありません。<a href="/apply">1 本目を申請する</a></p>
</div>`;
	}
	return html`
<table id="posts" width="100%" border="0" cellspacing="0" cellpadding="0" summary="申請された記事の一覧">
<tr><th width="24">No.</th><th>記事</th><th width="120">書いた人</th></tr>
${posts.map(postRow)}
</table>
<p align="right"><a href="#top">▲ページの先頭へ</a></p>`;
}

/** How many posts were added on each day, the latest day first */
function history(posts: Post[]) {
	const days = Map.groupBy(posts, (post) => dayFormat.format(new Date(post.listedAt)));
	return [...days]
		.reverse()
		.slice(0, HISTORY_DAYS)
		.map(([day, added]) => html`<dt>${day}</dt><dd>${added.length} 記事を追加</dd>`);
}

function side(posts: Post[]) {
	return html`
<h2>カウンタ</h2>
<div class="box center">
<p>あなたは</p>
<p><img src="/cgi-bin/counter.cgi" width="116" height="26" alt="アクセスカウンタ" class="counter"></p>
<p>人目の訪問者です。</p>
<p class="note">キリ番(${GOAL} の倍数、ゾロ目、1000 ごと)を踏むと金色に光ります。踏んだ方は <a href="${TAG_URL}" target="_blank">X</a> で教えてください。</p>
</div>

<h2>開催のご案内</h2>
<div class="box">
<dl>
<dt>日時</dt><dd>2026/12/27(日)〜2026/12/31(木) 23:59<br>GMT+9まで</dd>
<dt>会場</dt><dd>札幌、池袋、旭川、世界</dd>
<dt>目標</dt><dd>ブログ ${GOAL} 記事</dd>
</dl>
<p><img src="/2026/arrow.gif" width="9" height="9" alt=""> <a href="${EVENT_URL}" target="_blank">connpass で参加する</a></p>
</div>

<a name="history"></a>
<h2>更新履歴</h2>
<div class="box">
<dl>
${history(posts)}
<dt>2026/12</dt><dd>2026 年版を公開</dd>
</dl>
</div>

<h2>リンク</h2>
<div class="box center">
<p><a href="/"><img src="/2026/banner.gif" width="88" height="31" alt="力強くブログを108記事アウトプットする日"></a></p>
<p class="note">リンクはご自由にどうぞ。バナーは保存してお使いください。</p>
<p><img src="/2026/banner-html.gif" width="88" height="31" alt="HTML 4.01 + CSS 2.1"></p>
<p><img src="/2026/banner-800x600.gif" width="88" height="31" alt="800x600 BEST"></p>
<p class="note">800×600 以上の画面でご覧ください。</p>
</div>`;
}

/** Pass `undefined` when the posts could not be read */
export function renderPage(approved: Approved | undefined): string {
	const posts = approved?.posts;
	const latest = posts?.at(-1)?.listedAt;
	const main: Markup = approved
		? html`${meter(approved)}
<a name="posts"></a>
<h2>記事一覧</h2>
${approved.posts.length > 0 ? html`<div class="box">` : undefined}${postList(approved.posts)}${approved.posts.length > 0 ? html`</div>` : undefined}`
		: html`
<a name="posts"></a>
<h2>記事一覧</h2>
<div class="box"><p>ただいま一覧を表示できません。時間をおいてもう一度お試しください。</p></div>`;

	return html`<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01 Transitional//EN" "http://www.w3.org/TR/html4/loose.dtd">
<html lang="ja">
<head>
<meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
<meta http-equiv="Content-Style-Type" content="text/css">
<meta name="GENERATOR" content="IBM HomePage Builder 2001 V5.0.3 for Windows">
<title>力強くブログを108記事アウトプットする日 in 2026</title>
<meta name="description" content="108 本のブログが集まれば煩悩は消える。みんなでブログを 108 記事書く日の、2026 年の記事一覧です。">
<meta name="og:title" content="力強くブログを108記事アウトプットする日 in 2026">
<meta name="og:image" content="${SITE_URL}2026/card.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="力強くブログを108記事アウトプットする日 in 2026">
<meta name="twitter:image" content="${SITE_URL}2026/card.png">
<link rel="shortcut icon" href="/2026/favicon.ico" type="image/x-icon">
<style type="text/css">${STYLE}</style>
</head>
<body>
<a name="top"></a>
<table id="frame" width="760" align="center" border="0" cellspacing="0" cellpadding="0" summary="">
<tr id="head">
<td width="560"><img src="/2026/header.gif" width="560" height="180" alt="108 FORCE OUTPUT"></td>
<td width="200"><img src="/2026/bell.gif" width="200" height="180" alt=""></td>
</tr>
<tr><td colspan="2" id="title">
<table width="730" border="0" cellspacing="0" cellpadding="0" summary=""><tr>
<td>
<h1>力強くブログを108記事アウトプットする日 in 2026</h1>
<p>「さもなくばイメージ画像のように「あとはやるだけ」のものが複雑に絡み合って足枷になるぞ」 -- <a href="https://x.com/tomio2480" target="_blank">tomio2480</a></p>
<p class="credit"><a href="/2026/chairs.jpg" target="_blank">イメージ画像(クリックで拡大)</a> / 出典: <a href="${PHOTO_URL}" target="_blank">connpass(2023/08/11 の回)</a></p>
</td>
<td width="164" align="right"><a href="/2026/chairs.jpg" target="_blank"><img src="/2026/chairs-small.jpg" width="144" height="108" alt="イメージ画像: 絡み合って積み重なった白い椅子とテーブル" class="photo"></a></td>
</tr></table>
</td></tr>
<tr><td colspan="2" id="menu">
<table border="0" cellspacing="0" cellpadding="0" summary=""><tr>
${menuItem('申請する', '/apply', 'apply')}
${menuItem('記事一覧', '#posts')}
${menuItem('更新履歴', '#history')}
${menuItem('connpass', EVENT_URL)}
${menuItem('つぶやく', SHARE_URL)}
${menuItem('2025年', '/2025')}
${menuItem('2024年', '/2024')}
</tr></table>
</td></tr>
<tr><td colspan="2">
<table width="758" border="0" cellspacing="0" cellpadding="0" summary=""><tr valign="top">
<td width="180" id="side">${side(posts ?? [])}</td>
<td id="main">${main}</td>
</tr></table>
</td></tr>
<tr><td colspan="2" id="foot">
${latest ? html`最終更新 ${timeFormat.format(new Date(latest))}<br>` : undefined}
Since 2023.08.11 / 力強くアウトプットする日 / <a href="${TAG_URL}" target="_blank">#力強くアウトプットする日</a>
</td></tr>
</table>
</body>
</html>
`.text;
}
