<script>
	import { resolve } from '$app/paths';
	import { tankWarnings, usesMetric } from '$lib/species.js';
	import SpeciesPicker from './SpeciesPicker.svelte';
	import TankSizeWarnings from '$lib/Tanks/TankSizeWarnings.svelte';

	let { animal = {}, habitats, tempUnit, loading } = $props();
	// svelte-ignore state_referenced_locally
	let fields = $state({
		description: animal.description ?? '',
		quantity: animal.quantity ?? 1,
		habitat: animal.habitat ?? '',
		juvenile: animal.juvenile ?? false
	});
	let several = $state(fields.quantity > 1);
	let tank = $derived(habitats.find(({ id }) => id === fields.habitat));
	let warnings = $derived(tank ? tankWarnings(tank, [fields], usesMetric(tempUnit)) : []);
</script>

<div>
	<label for="description" class="mb-1.5 block text-sm font-bold text-stone-700">Species or type</label>
	<SpeciesPicker bind:value={fields.description} {loading} />
</div>
<div>
	<label for="habitat" class="mb-1.5 block text-sm font-bold text-stone-700">Tank or habitat</label>
	<select id="habitat" name="habitat" class="field" bind:value={fields.habitat} disabled={loading}>
		<option value="">No tank assigned</option>
		{#each habitats as habitat (habitat.id)}
			<option value={habitat.id}>{habitat.name}</option>
		{/each}
	</select>
	<a href={resolve('/animals/tanks')} class="mt-1 inline-block text-xs font-semibold text-emerald-700 hover:underline">Manage tanks</a>
</div>
<div>
	<label class="flex items-start gap-3 text-sm text-stone-700">
		<input type="checkbox" checked={several} onchange={(event) => {
			several = event.currentTarget.checked;
			fields.quantity = several ? 2 : 1;
		}} class="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" disabled={loading} />
		<span><strong class="block text-stone-800">More than one</strong>For fish, frogs or others you feed and track together.</span>
	</label>
	{#if several}
		<label class="mt-3 flex items-center gap-3 pl-8 text-sm text-stone-700">
			How many?
			<input id="quantity" name="quantity" type="number" min="1" max="10000" bind:value={fields.quantity} class="field w-28" required disabled={loading} />
		</label>
	{/if}
</div>
<label class="flex items-start gap-3 text-sm text-stone-700">
	<input type="checkbox" name="juvenile" bind:checked={fields.juvenile} class="mt-0.5 h-5 w-5 shrink-0 accent-emerald-700" disabled={loading} />
	<span><strong class="block text-stone-800">Still growing</strong>Skips the adult tank-size check for now.</span>
</label>
<TankSizeWarnings {warnings} />
