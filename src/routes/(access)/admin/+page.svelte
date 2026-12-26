<script lang="ts">
	import { formatDate, LIMITS, type Submission } from '$lib/submission';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>申請の管理</title>
</svelte:head>

{#snippet list(title: string, submissions: Submission[])}
	<section class="w-full max-w-3xl">
		<h2>{title}（{submissions.length}件）</h2>
		<ul class="flex flex-col gap-4 py-2">
			{#each submissions as submission (submission.id)}
				<li class="flex flex-col gap-1 border border-black p-2">
					<p class="break-words">
						<font color="blue">
							<a
								class="underline"
								href={submission.blogUrl}
								target="_blank"
								rel="noopener noreferrer">{submission.blogTitle}</a
							>
						</font>
						by
						<font color="blue">
							<a
								class="underline"
								href={submission.profileUrl}
								target="_blank"
								rel="noopener noreferrer">{submission.name}</a
							>
						</font>
					</p>
					<p class="break-all">{submission.blogUrl}</p>
					<p class="break-all">{submission.email} / {formatDate(submission.createdAt)} 申請</p>
					{#if submission.reviewedAt}
						<p class="break-all">
							{submission.reviewedBy} / {formatDate(submission.reviewedAt)} 処理
						</p>
					{/if}
					{#if submission.rejectionNote}
						<p class="break-words">理由: {submission.rejectionNote}</p>
					{/if}
					<div class="flex flex-wrap gap-4">
						{#if submission.status !== 'approved'}
							<form method="POST" action="?/approve">
								<input type="hidden" name="id" value={submission.id} />
								<button class="border border-black px-4 py-1">承認</button>
							</form>
						{/if}
						{#if submission.status !== 'rejected'}
							<form method="POST" action="?/reject" class="flex gap-1">
								<input type="hidden" name="id" value={submission.id} />
								<input
									class="border border-black px-2 py-1"
									name="note"
									maxlength={LIMITS.rejectionNote}
									placeholder="却下の理由（任意・申請者に表示）"
									aria-label="却下の理由"
								/>
								<button class="border border-black px-4 py-1">却下</button>
							</form>
						{/if}
					</div>
				</li>
			{:else}
				<li>ありません。</li>
			{/each}
		</ul>
	</section>
{/snippet}

{#if form?.message}
	<p role="alert"><font color="red">{form.message}</font></p>
{/if}

{@render list('承認待ち', data.pending)}
{@render list('承認済み', data.approved)}
{@render list('却下', data.rejected)}
