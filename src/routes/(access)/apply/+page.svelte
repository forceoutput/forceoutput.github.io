<script lang="ts">
	import { LIMITS } from '$lib/submission';

	let { form } = $props();

	const fields = [
		{ name: 'name', label: '名前', type: 'text', max: LIMITS.name },
		{ name: 'profileUrl', label: 'プロフィールの URL', type: 'url', max: LIMITS.url },
		{ name: 'blogTitle', label: '記事のタイトル', type: 'text', max: LIMITS.blogTitle },
		{ name: 'blogUrl', label: '記事の URL', type: 'url', max: LIMITS.url }
	] as const;
</script>

<svelte:head>
	<title>アウトプットを申請する</title>
</svelte:head>

{#snippet input(field: (typeof fields)[number], error: string | undefined)}
	<div class="flex flex-col gap-1">
		<label for={field.name}>{field.label}</label>
		<input
			class="border border-black px-2 py-1"
			id={field.name}
			name={field.name}
			type={field.type}
			maxlength={field.max}
			value={form?.values?.[field.name] ?? ''}
			placeholder={field.type === 'url' ? 'https://' : undefined}
			aria-invalid={error ? 'true' : undefined}
			aria-describedby={error ? `${field.name}-error` : undefined}
			required
		/>
		{#if error}
			<p id="{field.name}-error"><font color="red">{error}</font></p>
		{/if}
	</div>
{/snippet}

<h2>アウトプットを申請する</h2>
<p>承認されると、名前・プロフィール・記事が一覧に載ります。メールアドレスは公開されません。</p>

{#if form?.message}
	<p role="alert"><font color="red">{form.message}</font></p>
{/if}

<form method="POST" class="flex w-full max-w-xl flex-col gap-4">
	{#each fields as field (field.name)}
		{@render input(field, form?.errors?.[field.name])}
	{/each}
	<button class="border border-black px-4 py-2">申請する</button>
</form>
