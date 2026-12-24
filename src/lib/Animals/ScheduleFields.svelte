<script>
	import DateSelector from './DateSelector.svelte';

	let { loading, selectedDays = [], feedEvery = 0 } = $props();
	// svelte-ignore state_referenced_locally
	let mode = $state(feedEvery > 0 ? 'interval' : 'weekdays');
</script>

<fieldset>
	<legend class="mb-1.5 text-sm font-bold text-stone-700">Feeding schedule</legend>
	<div class="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">
		{#each [{ id: 'weekdays', label: 'Set weekdays' }, { id: 'interval', label: 'Every few days' }] as option (option.id)}
			<label class="cursor-pointer">
				<input type="radio" name="schedule" value={option.id} bind:group={mode} class="peer sr-only" disabled={loading} />
				<span class="flex min-h-10 items-center justify-center rounded-lg text-sm font-bold text-stone-500 peer-checked:bg-white peer-checked:text-stone-900 peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-600">{option.label}</span>
			</label>
		{/each}
	</div>
	{#if mode === 'interval'}
		<label class="flex items-center gap-3 text-sm text-stone-700">
			Every
			<input name="feedEvery" type="number" min="1" max="365" value={feedEvery || 7} class="field w-24" required disabled={loading} />
			days after the last feeding
		</label>
	{:else}
		<DateSelector {loading} {selectedDays} />
	{/if}
</fieldset>
