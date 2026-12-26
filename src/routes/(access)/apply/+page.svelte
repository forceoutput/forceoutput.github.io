<script lang="ts">
	import { applyAction, enhance } from '$app/forms';
	import { LIMITS } from '$lib/submission';
	import { onMount, tick } from 'svelte';
	import type { Bell } from './bell';

	/** The confirmation page opens this long after the press, so that the bell can be seen */
	const RINGING_MS = 2500;

	let { form } = $props();

	const fields = [
		{ name: 'name', label: '名前', type: 'text', max: LIMITS.name },
		{ name: 'profileUrl', label: 'プロフィールの URL', type: 'url', max: LIMITS.url },
		{ name: 'blogTitle', label: '記事のタイトル', type: 'text', max: LIMITS.blogTitle },
		{ name: 'blogUrl', label: '記事の URL', type: 'url', max: LIMITS.url }
	] as const;

	let formElement: HTMLFormElement;
	let canvas: HTMLCanvasElement;
	let bell = $state.raw<Bell>();
	let sending = false;
	/** The page that confirms the submission, once there is one */
	let confirmation = $state('');

	onMount(async () => {
		// Links keep loading whole pages, because an expired login redirects to another origin
		document.body.dataset.sveltekitReload = '';

		if (!navigator.gpu) return;
		try {
			const { createBell } = await import('./bell');
			bell = await createBell(canvas, () => (bell = undefined));
		} catch (cause) {
			console.warn('The bell is not available', cause);
		}
	});

	// Without the bell, the browser submits the form by itself
	$effect(() => {
		if (!bell) return;
		const { ring } = bell;
		return enhance(formElement, ({ cancel }) => {
			const pressedAt = performance.now();
			try {
				ring();
			} catch (cause) {
				console.warn('The bell did not ring', cause);
			}
			canvas.scrollIntoView({ block: 'nearest' });

			// Pressing again only rings the bell again
			if (sending) return cancel();
			sending = true;

			return async ({ result }) => {
				if (result.type === 'redirect') {
					confirmation = result.location;
					const remaining = RINGING_MS - (performance.now() - pressedAt);
					setTimeout(() => location.assign(result.location), remaining);
				} else if (result.type === 'failure') {
					sending = false;
					await applyAction(result);
					await tick();
					const problem = document.querySelector<HTMLElement>('[role="alert"], [aria-invalid]');
					problem?.focus();
					problem?.scrollIntoView({ block: 'nearest' });
				} else {
					// Expired login, no connection or a server error: the browser shows what happened
					HTMLFormElement.prototype.submit.call(formElement);
				}
			};
		}).destroy;
	});

	/** The browser can bring this page back as it was left */
	function onpageshow(event: PageTransitionEvent) {
		if (event.persisted) {
			sending = false;
			confirmation = '';
		}
	}
</script>

<svelte:window {onpageshow} />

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
			defaultValue={form?.values?.[field.name] ?? ''}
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

<form bind:this={formElement} method="POST" class="flex w-full max-w-xl flex-col gap-4">
	{#each fields as field (field.name)}
		{@render input(field, form?.errors?.[field.name])}
	{/each}
	<label class="flex items-baseline gap-2">
		<input type="checkbox" name="mostlyAi" defaultChecked={form?.values?.mostlyAi} />
		この記事の8割以上は AI によるものだと思う（自己申告。当てはまらなければ空欄のままで申請できます）
	</label>
	<button class="border border-black px-4 py-2">申請する</button>
</form>

<div class="w-full max-w-xl text-center">
	<p role="status" class="min-h-6">
		{#if confirmation}
			申請しました。<a class="text-[blue] underline" href={confirmation}>完了ページへ</a>
		{/if}
	</p>
	<canvas
		bind:this={canvas}
		class="h-72 w-full {bell ? 'block' : 'hidden'}"
		aria-hidden="true"
	></canvas>
</div>
