<script>
	import { page } from '$app/stores';
	import { resolve } from '$app/paths';
	import { Copy, Check } from 'lucide-svelte';

	let { animal, open = false } = $props();
	let copied = $state(false);
	let error = $state('');
	let url = $derived(
		`${$page.url.origin}${resolve('/animals/add-food')}?animalId=${encodeURIComponent(animal.id)}`
	);

	async function copy() {
		try {
			await navigator.clipboard.writeText(url);
			copied = true;
			error = '';
		} catch (cause) {
			console.error('Failed to copy NFC link:', cause);
			copied = false;
			error = 'Could not copy the link. Select it above and copy it manually.';
		}
	}
</script>

<details class="card" {open}>
	<summary class="cursor-pointer text-sm font-bold text-stone-700">Set up an NFC feeding sticker</summary>
	<p class="mt-3 text-sm text-stone-500">
		Write this link to a sticker with an NFC-writing app. Tapping it opens the feeding form for {animal.name}.
		Nothing is logged until you submit the form.
	</p>
	<div class="mt-3 flex gap-2">
		<input class="field min-w-0" type="url" readonly value={url} aria-label="NFC feeding link" onfocus={(event) => event.currentTarget.select()} />
		<button type="button" class="secondary-button shrink-0" onclick={copy}>
			{#if copied}<Check size={17} /> Copied{:else}<Copy size={17} /> Copy link{/if}
		</button>
	</div>
	{#if error}<p class="mt-2 error" role="alert">{error}</p>{/if}
</details>
