<script>
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { fromDateTimeLocal, toDateTimeLocal } from '$lib/dates.js';
	import DuplicateWarning from '$lib/DuplicateWarning.svelte';

	let { data, form } = $props();

	// svelte-ignore state_referenced_locally
	let selected = $state(data.selectedId);
	let foodItemId = $state('');
	let fedLocal = $state('');
	let isoDate = $derived(fromDateTimeLocal(fedLocal));
	let foodItem = $derived(data.foodItems.find((item) => item.id === foodItemId));
	// The warning is about one animal, so it no longer applies once another is picked.
	let needsConfirm = $derived(!!form?.duplicates?.length && form.confirm === selected);

	onMount(() => {
		fedLocal = toDateTimeLocal(data.date);
	});
</script>

<svelte:head>
	<title>Add a feeding</title>
</svelte:head>

<div class="mx-auto max-w-xl">
	<header class="mb-5">
		<p class="text-sm font-bold text-emerald-700">Log entry</p>
		<h1 class="mt-1 font-lora text-3xl font-semibold">Add a feeding</h1>
	</header>
	<section class="surface p-5 sm:p-6">
		<form class="flex flex-col gap-5" method="post" action="?/add" use:enhance>
			{#if form?.error}
				<p class="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{form.error}</p>
			{/if}
			<div>
				<label for="animal" class="mb-1.5 block text-sm font-bold text-stone-700">Animal</label>
				<select id="animal" class="field" name="animal" bind:value={selected} required>
					<option value="" disabled>Choose an animal</option>
					{#each data.animals as animal (animal.id)}
						<option value={animal.id}>{animal.habitatName ? `${animal.habitatName} · ` : ''}{animal.name}</option>
					{/each}
				</select>
			</div>
			{#if data.foodItems.length}
				<div class="grid grid-cols-[1fr_8rem] gap-3">
					<div>
						<label for="foodItem" class="mb-1.5 block text-sm font-bold text-stone-700">From stock <span class="font-normal text-stone-400">· optional</span></label>
						<select id="foodItem" name="foodItem" class="field" bind:value={foodItemId}>
							<option value="">Not from stock</option>
							{#each data.foodItems as item (item.id)}
								<option value={item.id}>{item.name} ({item.quantity} {item.unit} left)</option>
							{/each}
						</select>
					</div>
					<div>
						<label for="foodUsed" class="mb-1.5 block truncate text-sm font-bold text-stone-700">Used{foodItem?.unit ? ` (${foodItem.unit})` : ''}</label>
						<input id="foodUsed" name="foodUsed" type="number" min="0" step="any" class="field" value="1" disabled={!foodItem} />
					</div>
				</div>
			{/if}
			<div class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="food" class="mb-1.5 block text-sm font-bold text-stone-700">Food</label>
					<input id="food" type="text" name="food" class="field" placeholder={foodItem ? foodItem.name : 'What did you feed?'} maxlength="200" required={!foodItem} />
				</div>
				<div>
					<label for="amount" class="mb-1.5 block text-sm font-bold text-stone-700">Amount <span class="font-normal text-stone-400">· optional</span></label>
					<input id="amount" type="text" name="amount" class="field" placeholder="e.g. 6 or a pinch" maxlength="100" />
				</div>
			</div>
			<div>
				<label for="fed" class="mb-1.5 block text-sm font-bold text-stone-700">Date and time fed <span class="font-normal text-stone-400">· your local time</span></label>
				<input id="fed" name="fed_local" type="datetime-local" class="field" required bind:value={fedLocal} />
				<input name="fed" type="hidden" value={isoDate} />
			</div>
			<label class="flex items-center gap-3 text-sm text-stone-700">
				<input type="checkbox" name="refused" class="h-4 w-4 accent-emerald-700" />
				Refused the food <span class="text-stone-500">(stays due, stock isn't used)</span>
			</label>
			{#if needsConfirm}
				<DuplicateWarning duplicates={form.duplicates} />
				<input type="hidden" name="confirm" value={form.confirm} />
			{/if}
			<button type="submit" class="primary-button w-full">{needsConfirm ? 'Log it anyway' : 'Save feeding'}</button>
		</form>
	</section>
</div>
