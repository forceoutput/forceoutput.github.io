<script lang="ts">
	let { data } = $props();

	// Plain values, not promises, so that `{#await}` renders them on the server too
	const counts = $derived({
		blogCount: data.responseData.data.length,
		releaseCount: data.responseData.release.length
	});
</script>

<svelte:head>
	<title>力強くブログを108記事アウトプットする日 in 2025</title>
	<meta
		name="description"
		content="'さもなくばイメージ画像のように「あとはやるだけ」のものが複雑に絡み合って足枷になるぞ．—— tomio2480'"
	/>
	<meta
		name="og:image"
		content="https://media.connpass.com/thumbs/a8/c5/a8c5a75cd0917b3344a86de8c15983e9.png"
	/>
	<meta name="og:title" content="力強くブログを108記事アウトプットする日" />
	<meta
		name="twitter:image"
		content="https://media.connpass.com/thumbs/a8/c5/a8c5a75cd0917b3344a86de8c15983e9.png"
	/>
	<meta name="twitter:title" content="力強くブログを108記事アウトプットする日" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:creator" content="@tomio2480" />
</svelte:head>

<main class="md:max-x-[500px] flex max-h-full flex-col items-center justify-center gap-1 px-5 py-8">
	<img
		src="https://media.connpass.com/thumbs/a8/c5/a8c5a75cd0917b3344a86de8c15983e9.png"
		alt="建物の外側に放置されている複数の椅子が絡み合って、複雑な様子を写した画像"
	/>
	<blockquote>
		'さもなくばイメージ画像のように「あとはやるだけ」のものが複雑に絡み合って足枷になるぞ'
		<cite
			>-- <a
				class="underline"
				href="https://x.com/tomio2480"
				target="_blank"
				rel="noopener noreferrer">tomio2480</a
			></cite
		>
	</blockquote>
	<h1>力強くブログを108記事アウトプットする日 in 2025</h1>
	<h2>
		{#await counts}
			<span>...</span>
		{:then count}
			<span>{count.blogCount}記事</span>
			+
			<span>{count.releaseCount}リリース</span>
		{/await}
		/ 108アウトプット
	</h2>
	{#await counts then count}
		{#if count.blogCount + count.releaseCount >= 108 || new Date() >= new Date('2025-12-31T23:59:59+09:00')}
			<!-- 久しぶりだね. font タグだよ. 後方互換性に感謝 -->
			<!-- svelte-ignore a11y_distracting_elements -->
			<div style="width: 100%; opacity: ${(count.blogCount + count.releaseCount) / 108};">
				<marquee
					><font size="7"
						><font color="#ff0000">煩</font><font color="#ff1900">悩</font><font color="#ff3200"
							>撃</font
						><font color="#ff4b00">滅</font><font color="#ff6400">†</font><font color="#ff7d00"
							>煩</font
						><font color="#ff9600">悩</font><font color="#ffaf00">撃</font><font color="#ffaa00"
							>滅</font
						><font color="#ffb800">†</font><font color="#ffc500">煩</font><font color="#ffd300"
							>悩</font
						><font color="#ffe100">撃</font><font color="#ffee00">滅</font><font color="#fffc00"
							>†</font
						><font color="#ffff00">煩</font><font color="#e0ef00">悩</font><font color="#b9dc00"
							>撃</font
						><font color="#92c900">滅</font><font color="#6cb500">†</font><font color="#45a200"
							>煩</font
						><font color="#1e8f00">悩</font><font color="#007c00">撃</font><font color="#008307"
							>滅</font
						><font color="#00972e">†</font><font color="#00aa55">煩</font><font color="#00bd7b"
							>悩</font
						><font color="#00d0a2">撃</font><font color="#00e4c8">滅</font><font color="#00f7ef"
							>†</font
						><font color="#00ffff">煩</font><font color="#00e7ff">悩</font><font color="#00c1ff"
							>撃</font
						><font color="#009aff">滅</font><font color="#0073ff">†</font><font color="#004dff"
							>煩</font
						><font color="#0026ff">悩</font><font color="#0000ff">撃</font><font color="#0000ff"
							>滅</font
						></font
					></marquee
				>
			</div>
		{/if}
	{/await}
	<h3>
		<font color="blue">
			<a
				class="underline"
				target="_blank"
				rel="noopener noreferer"
				href="https://x.com/hashtag/%E5%8A%9B%E5%BC%B7%E3%81%8F%E3%82%A2%E3%82%A6%E3%83%88%E3%83%97%E3%83%83%E3%83%88%E3%81%99%E3%82%8B%E6%97%A5"
				>#力強くブログを108記事アウトプットする日</a
			>
		</font>
	</h3>
	<h3>
		<font color="blue">
			<a href="https://forceoutput.connpass.com/event/372351/" class="underline" target="_blank"
				>connpass</a
			>
		</font>
	</h3>
	<h3>
		<font color="blue">
			<a href="/" class="underline">2026年のページ</a>
		</font>
	</h3>
	<div>
		<font color="red">
			<a
				class="underline"
				target="_blank"
				href="https://twitter.com/intent/tweet?text=%23%E5%8A%9B%E5%BC%B7%E3%81%8F%E3%82%A2%E3%82%A6%E3%83%88%E3%83%97%E3%83%83%E3%83%88%E3%81%99%E3%82%8B%E6%97%A5%0Ahttps%3A%2F%2F108.forceoutput.workers.dev%2F"
				>☆☆☆つぶやく☆☆☆</a
			>
		</font>
	</div>
	{#await data.responseData}
		<p>loading...</p>
	{:then res}
		<section class="w-full">
			<h1>リリース</h1>
			<ul>
				{#if res.release.length === 0}
					<li>まだリリースはありません。</li>
				{/if}
				{#each res.release as rel}
					<li>
						<span>No.{rel.id} </span>
						<font color="blue">
							<a class="underline" href={rel.releaseUrl} target="_blank" rel="noopener noreferrer"
								>{rel.releaseTitle}</a
							>
						</font>
						<span>by</span>
						<font color="blue">
							<a class="underline" href={rel.profileUrl} target="_blank" rel="noopener noreferrer"
								>{rel.name}</a
							>
						</font>
					</li>
				{/each}
				{#each res.release as rel}
					<li>
						<span>No.{rel.id} </span>
						<font color="blue">
							<a class="underline" href={rel.releaseUrl} target="_blank" rel="noopener noreferrer"
								>{rel.releaseTitle}</a
							>
						</font>
						<span>by</span>
						<font color="blue">
							<a class="underline" href={rel.profileUrl} target="_blank" rel="noopener noreferrer"
								>{rel.name}</a
							>
						</font>
					</li>
				{/each}
			</ul>
		</section>
		<hr />
		<section class="w-full">
			<h1>記事</h1>
			<ul>
				{#if res.data.length === 0}
					<li>まだアウトプットがありません.</li>
				{/if}
				{#each res.data as blog}
					<li>
						<span>No.{blog.id} </span>
						<font color="blue">
							<a class="underline" href={blog.blogUrl} target="_blank" rel="noopener noreferrer"
								>{blog.blogTitle}</a
							>
						</font>
						<span>by</span>
						<font color="blue">
							<a class="underline" href={blog.profileUrl} target="_blank" rel="noopener noreferrer"
								>{blog.name}</a
							>
						</font>
					</li>
				{/each}
			</ul>
		</section>
	{/await}
</main>
