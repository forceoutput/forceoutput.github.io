<script lang="ts">
	import { formatDate, mostlyAiLabel, STATUS_LABELS } from '$lib/submission';
	import { xPostUrl } from '$lib/x-post';

	let { data } = $props();

	const justSubmitted = $derived(data.submitted ? data.submissions[0] : undefined);
</script>

<svelte:head>
	<title>自分の申請</title>
</svelte:head>

<h2>自分の申請</h2>

{#if data.submitted}
	<p role="status">申請しました。承認されると一覧に載ります。</p>
{/if}
{#if justSubmitted}
	<a
		class="border border-black px-4 py-2"
		href={xPostUrl(justSubmitted)}
		target="_blank"
		rel="noopener noreferrer">X に投稿する</a
	>
{/if}

<ul class="flex w-full max-w-xl flex-col gap-4">
	{#each data.submissions as submission (submission.id)}
		<li>
			<p>【{STATUS_LABELS[submission.status]}】{formatDate(submission.createdAt)} 申請</p>
			<p class="break-words">
				<font color="blue">
					<a class="underline" href={submission.blogUrl} target="_blank" rel="noopener noreferrer"
						>{submission.blogTitle}</a
					>
				</font>
			</p>
			<p>AI 生成の自己申告: {mostlyAiLabel(submission.mostlyAi)}</p>
			{#if submission.status !== 'rejected'}
				<a
					class="mt-1 inline-block border border-black px-4 py-1"
					href={xPostUrl(submission)}
					target="_blank"
					rel="noopener noreferrer">X に投稿する</a
				>
			{:else if submission.rejectionNote}
				<p class="break-words">理由: {submission.rejectionNote}</p>
			{/if}
		</li>
	{:else}
		<li>まだ申請がありません。</li>
	{/each}
</ul>
