import { css } from './markup';

/** Checked against CSS 2.1 by tools/lint-2026/css2.js */
export const STYLE = css`
	body {
		margin: 0;
		padding: 10px 0 20px;
		color: #12212e;
		background: #969fa6 url(/2026/bg.gif);
	}
	body,
	td,
	th {
		font-family: 'MS PGothic', Osaka, 'Hiragino Kaku Gothic ProN', sans-serif;
		font-size: 12px;
		line-height: 1.5;
	}
	img {
		border: 0;
	}
	h1,
	h2,
	p,
	dl,
	dd {
		margin: 0;
	}
	a:link {
		color: #0050a8;
	}
	a:visited {
		color: #6a3a7c;
	}
	a:hover,
	a:active {
		color: #d64b00;
	}

	#frame {
		border: 1px solid #12212e;
		background: #dde3e8;
	}
	#head img {
		display: block;
	}
	#title {
		padding: 7px 14px 6px;
		border-top: 1px solid #7fd8ff;
		border-bottom: 1px solid #12212e;
		color: #ffffff;
		background: #1b2e3e;
	}
	#title h1 {
		font-size: 18px;
		line-height: 1.3;
	}
	#title p {
		color: #b4c8d6;
	}
	#title .photo {
		display: block;
		border: 3px outset #c4ced6;
	}
	#title a:hover .photo {
		border-color: #ff6600;
	}
	#title .credit {
		padding-top: 10px;
	}
	#title p a {
		color: #7fd8ff;
	}
	#menu {
		padding: 9px 9px 5px;
		border-bottom: 1px solid #8fa0ad;
	}
	#menu a {
		display: block;
		width: 104px;
		height: 30px;
		font-weight: bold;
		line-height: 27px;
		text-align: center;
		text-decoration: none;
		text-shadow: #0b3f68 0 1px 1px;
		color: #ffffff;
		background: url(/2026/button-blue.gif) no-repeat;
	}
	#menu a.apply {
		text-shadow: #8a3000 0 1px 1px;
		background-image: url(/2026/button-orange.gif);
	}
	#menu a:hover,
	#menu a:active {
		background-position: 0 -30px;
	}

	#side {
		padding: 10px 0 14px 10px;
	}
	#main {
		padding: 10px 10px 14px;
	}
	h2 {
		padding-left: 8px;
		border: 1px solid #70808d;
		border-left: 6px solid #ff6600;
		font-size: 12px;
		line-height: 22px;
		background: url(/2026/bar.gif) repeat-x;
	}
	.box {
		margin-bottom: 10px;
		padding: 8px;
		border: 1px solid #70808d;
		border-top: 0;
		background: #eef2f5;
	}
	.box p {
		margin-bottom: 6px;
	}
	.box dt {
		font-weight: bold;
		color: #b54400;
	}
	.box dd {
		padding-bottom: 5px;
	}
	.center {
		text-align: center;
	}
	.note {
		color: #4a5b68;
	}
	.counter {
		border: 2px inset #c4ced6;
	}

	#beads {
		text-align: center;
	}
	#beads table {
		margin-bottom: 8px;
	}
	#beads td {
		padding: 0 6px;
		text-align: center;
	}
	#beads td b {
		font-size: 28px;
		line-height: 1.2;
		color: #b54400;
	}
	#beads td b.rainbow {
		padding: 0 6px;
		background: #12212e;
	}
	#beads .count {
		border-left: 1px solid #a5b3be;
	}
	#beads img {
		vertical-align: top;
	}
	#victory {
		font-family: 'MS PMincho', 'Hiragino Mincho ProN', serif;
		font-size: 40px;
		font-weight: bold;
		line-height: 1.3;
		letter-spacing: 6px;
		background: #12212e;
	}

	#posts {
		border-collapse: collapse;
		table-layout: fixed;
		margin-bottom: 8px;
	}
	#posts th,
	#posts td {
		padding: 4px 6px;
		border: 1px solid #a5b3be;
		vertical-align: top;
		text-align: left;
		background: #ffffff;
	}
	#posts th {
		color: #ffffff;
		background: #2c4558;
	}
	#posts tr.even td {
		background: #eef4f8;
	}
	#posts td.number {
		text-align: right;
		font-family: 'Courier New', monospace;
		color: #4a5b68;
	}
	#posts td.title {
		font-size: 14px;
	}

	#foot {
		padding: 8px 14px;
		border-top: 1px solid #8fa0ad;
		color: #b4c8d6;
		background: #1b2e3e;
	}
	#foot a:link,
	#foot a:visited {
		color: #7fd8ff;
	}
`;
