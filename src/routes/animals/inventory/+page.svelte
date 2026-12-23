<script>
	import { enhance } from '$app/forms';
	import { clearAfterSave } from '$lib/forms.js';
	import { Package, Plus, Trash2, TriangleAlert } from 'lucide-svelte';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>Food stock · CritterCare</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col gap-5">
	<header>
		<p class="text-sm font-bold text-emerald-700">Pantry</p>
		<h1 class="mt-1 font-lora text-3xl font-semibold">Food stock</h1>
		<p class="mt-1 text-sm text-stone-500">Pick an item when you log a feeding and it counts down here.</p>
	</header>
	{#if form?.error}<p class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{form.error}</p>{/if}

	<section class="grid gap-3">
		{#each data.items as item (item.id)}
			<article class="surface p-4">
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
							<button class="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${item.name}`}><Trash2 size={16} /></button>
						</form>
					{/if}
				</div>
				{#if data.household.canEdit}
					<form method="POST" action="?/restock" use:enhance={clearAfterSave} class="mt-3 flex gap-2">
						<input type="hidden" name="id" value={item.id} />
						<input name="amount" type="number" step="any" class="field min-h-10 py-2" placeholder="Amount to add" aria-label={`Amount of ${item.name} to add`} required />
						<button class="secondary-button min-h-10 shrink-0"><Plus size={16} /> Restock</button>
					</form>
				{/if}
			</article>
		{:else}
			<div class="surface flex flex-col items-center px-6 py-10 text-center">
				<Package size={28} class="mb-3 text-emerald-700" />
				<p class="font-semibold text-stone-800">Nothing in stock yet</p>
			</div>
		{/each}
	</section>

	{#if data.household.canEdit}
		<section class="surface p-4 sm:p-5">
			<h2 class="mb-4 font-lora text-xl font-semibold">Add a food</h2>
			<form method="POST" action="?/add" use:enhance={clearAfterSave} class="grid grid-cols-2 gap-3">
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
</div>
