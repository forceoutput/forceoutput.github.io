<script lang="ts">
	let { data, children } = $props();
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="flex flex-col items-center gap-4 px-5 py-8">
	<h1>力強くブログを108記事アウトプットする日</h1>
	<nav>
		<font color="blue">
			<a class="underline" href="/">一覧</a>
			<a class="underline" href="/apply">申請する</a>
			<a class="underline" href="/my">自分の申請</a>
			{#if data.user.isAdmin}
				<a class="underline" href="/admin">管理</a>
			{/if}
		</font>
	</nav>
	<p>
		{data.user.email} でログイン中
		<font color="blue"><a class="underline" href="/cdn-cgi/access/logout">ログアウト</a></font>
	</p>
	{@render children()}
</main>
