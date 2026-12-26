<script lang="ts">
	import { formatDate, LIMITS } from '$lib/submission';

	let { data, form } = $props();

	const isSuccess = (result: string) => /^2\d\d$/.test(result);

	function describe(result: string) {
		if (isSuccess(result)) return '成功';
		if (result === 'timeout') return '失敗（時間内に応答がありません）';
		if (result === 'unreachable') return '失敗（接続できません）';
		return `失敗（HTTP ${result}）`;
	}
</script>

<svelte:head>
	<title>webhook の管理</title>
</svelte:head>

<h2>webhook</h2>
<p>申請があると、登録した URL に通知します。Slack と Discord 以外には JSON を送ります。</p>

{#if form?.message}
	<p role="alert"><font color="red">{form.message}</font></p>
{/if}

{#if data.webhooks}
	<ul class="flex w-full max-w-3xl flex-col gap-4">
		{#each data.webhooks as webhook (webhook.id)}
			<li class="flex flex-col gap-1 border border-black p-2">
				<p class="break-words">{webhook.name}</p>
				<p class="break-all">{webhook.maskedUrl}</p>
				<p class="break-all">{webhook.createdBy} / {formatDate(webhook.createdAt)} 登録</p>
				<p>
					最後の送信:
					{#if webhook.lastSentAt && webhook.lastResult}
						<font color={isSuccess(webhook.lastResult) ? 'green' : 'red'}
							>{describe(webhook.lastResult)}</font
						>（{formatDate(webhook.lastSentAt)}）
					{:else}
						まだありません
					{/if}
				</p>
				{#if webhook.lastFailedAt && webhook.lastFailure && webhook.lastFailedAt !== webhook.lastSentAt}
					<p>
						最後の失敗:
						<font color="red">{describe(webhook.lastFailure)}</font>（{formatDate(
							webhook.lastFailedAt
						)}）
					</p>
				{/if}
				<div class="flex flex-wrap gap-4">
					<form method="POST" action="?/test">
						<input type="hidden" name="id" value={webhook.id} />
						<button class="border border-black px-4 py-1">テスト通知を送る</button>
					</form>
					<form method="POST" action="?/delete">
						<input type="hidden" name="id" value={webhook.id} />
						<button class="border border-black px-4 py-1">削除</button>
					</form>
				</div>
			</li>
		{:else}
			<li>ありません。</li>
		{/each}
	</ul>

	<h2>追加（{data.max}件まで）</h2>
	<form method="POST" action="?/add" class="flex w-full max-w-xl flex-col gap-4">
		<div class="flex flex-col gap-1">
			<label for="name">名前（送信先のチャンネルなど）</label>
			<input
				class="border border-black px-2 py-1"
				id="name"
				name="name"
				maxlength={LIMITS.name}
				value={form?.name ?? ''}
				required
			/>
		</div>
		<div class="flex flex-col gap-1">
			<label for="url">URL（登録後は表示されません）</label>
			<input
				class="border border-black px-2 py-1"
				id="url"
				name="url"
				type="url"
				maxlength={LIMITS.url}
				placeholder="https://"
				autocomplete="off"
				required
			/>
		</div>
		<button class="border border-black px-4 py-2">追加</button>
	</form>
{:else}
	<p role="alert">
		<font color="red"
			>webhook
			の一覧を読み込めません。データベースのマイグレーションが適用されているか確認してください。</font
		>
	</p>
{/if}
