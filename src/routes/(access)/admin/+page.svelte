<script lang="ts">
	import {
		formatDate,
		LIMITS,
		mostlyAiLabel,
		STATUS_LABELS,
		type SubmissionStatus
	} from '$lib/submission';

	let { data, form } = $props();

	const statuses: SubmissionStatus[] = ['pending', 'approved', 'rejected'];
	const view = $derived(`status=${data.status}&page=${data.page}`);
</script>

<svelte:head>
	<title>申請の管理</title>
</svelte:head>

{#snippet noteInput()}
	<input
		class="border border-black px-2 py-1"
		name="note"
		maxlength={LIMITS.rejectionNote}
		placeholder="却下の理由（任意・申請者に表示）"
		aria-label="却下の理由"
	/>
{/snippet}

{#snippet pager()}
	{#if data.pages > 1}
		<nav aria-label="ページ">
			<font color="blue">
				{#if data.page > 1}
					<a class="underline" href="/admin?status={data.status}&page={data.page - 1}">前へ</a>
				{/if}
				{#if data.page < data.pages}
					<a class="underline" href="/admin?status={data.status}&page={data.page + 1}">次へ</a>
				{/if}
			</font>
			{data.page} / {data.pages} ページ
		</nav>
	{/if}
{/snippet}

{#if form?.message}
	<p role="alert"><font color="red">{form.message}</font></p>
{/if}

<nav aria-label="状態">
	{#each statuses as status (status)}
		<font color="blue">
			<a
				class="underline"
				href="/admin?status={status}"
				aria-current={status === data.status ? 'page' : undefined}
				>{STATUS_LABELS[status]}（{data.counts[status]}件）</a
			>
		</font>
	{/each}
	<font color="blue"><a class="underline" href="/admin/webhooks">webhook</a></font>
</nav>

<h2>{STATUS_LABELS[data.status]}（全{data.counts[data.status]}件）</h2>
{@render pager()}

<ul class="flex w-full max-w-3xl flex-col gap-4">
	{#each data.submissions as submission (submission.id)}
		<li class="flex flex-col gap-1 border border-black p-2">
			<p class="break-words">#{submission.id} {submission.blogTitle}</p>
			<p class="break-all">
				記事:
				<font color="blue">
					<a class="underline" href={submission.blogUrl} target="_blank" rel="noopener noreferrer"
						>{submission.blogUrl}</a
					>
				</font>
			</p>
			<p class="break-words">名前: {submission.name}</p>
			<p class="break-all">
				プロフィール:
				<font color="blue">
					<a
						class="underline"
						href={submission.profileUrl}
						target="_blank"
						rel="noopener noreferrer">{submission.profileUrl}</a
					>
				</font>
			</p>
			<p>AI 生成の自己申告: {mostlyAiLabel(submission.mostlyAi)}</p>
			<p class="break-all">{submission.email} / {formatDate(submission.createdAt)} 申請</p>
			{#if submission.reviewedAt}
				<p class="break-all">{submission.reviewedBy} / {formatDate(submission.reviewedAt)} 処理</p>
			{/if}
			{#if submission.rejectionNote}
				<p class="break-words">理由: {submission.rejectionNote}</p>
			{/if}
			{#if submission.duplicates.length > 0}
				<div>
					<p><font color="red">同じ記事かもしれない申請</font></p>
					<ul class="list-disc pl-5">
						{#each submission.duplicates as duplicate (duplicate.id)}
							<li class="break-all">
								#{duplicate.id}【{STATUS_LABELS[duplicate.status]}】{duplicate.blogTitle} / {duplicate.blogUrl}
								/ {duplicate.email}
							</li>
						{/each}
					</ul>
				</div>
			{/if}
			<div class="flex flex-wrap gap-4">
				{#if submission.status !== 'approved'}
					<form method="POST" action="?/approve&{view}">
						<input type="hidden" name="id" value={submission.id} />
						<button class="border border-black px-4 py-1">承認</button>
					</form>
				{/if}
				{#if submission.status !== 'rejected'}
					<form method="POST" action="?/reject&{view}" class="flex gap-1">
						<input type="hidden" name="id" value={submission.id} />
						{@render noteInput()}
						<button class="border border-black px-4 py-1">却下</button>
					</form>
				{/if}
			</div>
			{#if submission.status === 'pending' && submission.pendingCount > 1}
				<details>
					<summary>この申請者の承認待ち {submission.pendingCount}件をまとめて却下</summary>
					<form method="POST" action="?/rejectAll&{view}" class="flex flex-wrap gap-1 py-1">
						<input type="hidden" name="email" value={submission.email} />
						{@render noteInput()}
						<button class="border border-black px-4 py-1"
							>{submission.pendingCount}件すべて却下</button
						>
					</form>
				</details>
			{/if}
		</li>
	{:else}
		<li>ありません。</li>
	{/each}
</ul>
{@render pager()}
