<script>
	import AddToggle from '$lib/AddToggle.svelte';
	import PageHeader from '$lib/PageHeader.svelte';
	import { enhance } from '$app/forms';
	import { clearAfterSave, closeAfterSave } from '$lib/forms.js';
	import { Package, Plus, Trash2, TriangleAlert } from 'lucide-svelte';

	let { data, form } = $props();
	let adding = $state(false);
	// With an empty list there is nothing to push down, so go straight to the form.
	let showForm = $derived(data.household.canEdit && (adding || !data.items.length));
</script>

<svelte:head>
	<title>Food stock · CritterCare</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col gap-5">
	<PageHeader title="Food stock">
		Pick an item when you log a feeding and it counts down here.
		{#snippet actions()}
			{#if data.household.canEdit && data.items.length}<AddToggle label="Add food" bind:adding />{/if}
		{/snippet}
	</PageHeader>
	{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}

	{#if showForm}
		<section class="card">
			<h2 class="mb-4 section-title">Add a food</h2>
			<form method="POST" action="?/add" use:enhance={closeAfterSave(() => (adding = false))} class="grid grid-cols-2 gap-3">
				<div>
					<label for="name" class="mb-1.5 block text-sm font-bold text-stone-700">Food</label>
					<input id="name" name="name" class="field" placeholder="e.g. Crickets" required maxlength="100" />
				</div>
				<div>
					<label for="unit" class="mb-1.5 block text-sm font-bold text-stone-700">Counted in</label>
					<input id="unit" name="unit" class="field" placeholder="e.g. pieces, cubes, g" maxlength="30" />
				</div>
				<div>
					<label for="quantity" class="mb-1.5 block text-sm font-bold text-stone-700">In stock</label>
					<input id="quantity" name="quantity" type="number" min="0" step="any" class="field" required />
				</div>
				<div>
					<label for="lowAt" class="mb-1.5 block text-sm font-bold text-stone-700">Warn me at</label>
					<input id="lowAt" name="lowAt" type="number" min="0" step="any" value="0" class="field" />
				</div>
				<button class="primary-button col-span-2"><Plus size={17} /> Add food</button>
			</form>
		</section>
	{/if}

	<section class="grid gap-3">
		{#each data.items as item (item.id)}
			<article class="card">
				<div class="flex items-start justify-between gap-3">
					<div>
						<h2 class="font-semibold text-stone-900">{item.name}</h2>
						<p class="text-sm text-stone-500"><strong class="text-lg text-stone-900">{item.quantity}</strong> {item.unit} left</p>
						{#if item.quantity <= item.lowAt}
							<p class="mt-1 inline-flex items-center gap-1 text-xs font-bold text-amber-800"><TriangleAlert size={13} /> {item.quantity ? 'Running low' : 'Out of stock'}</p>
						{/if}
					</div>
					{#if data.household.canEdit}
						<form method="POST" action="?/remove" use:enhance={({ cancel }) => {
							if (!confirm(`Remove ${item.name} from your stock? Past feedings are kept.`)) cancel();
						}}>
							<input type="hidden" name="id" value={item.id} />
							<button class="icon-button" aria-label={`Remove ${item.name}`}><Trash2 size={16} /></button>
						</form>
					{/if}
				</div>
				{#if data.household.canEdit}
					<form method="POST" action="?/restock" use:enhance={clearAfterSave} class="mt-3 flex gap-2">
						<input type="hidden" name="id" value={item.id} />
						<input name="amount" type="number" step="any" class="field" placeholder="Amount to add" aria-label={`Amount of ${item.name} to add`} required />
						<button class="secondary-button shrink-0"><Plus size={16} /> Restock</button>
					</form>
				{/if}
			</article>
		{:else}
			<div class="empty-state">
				<Package size={28} class="mb-3 text-emerald-700" />
				<p class="font-semibold text-stone-800">Nothing in stock yet</p>
			</div>
		{/each}
	</section>
</div>
