<script>
	import { TriangleAlert } from 'lucide-svelte';
	import { timeSince } from '$lib/dates.js';

	let { duplicates } = $props();
</script>

<div class="flex gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950" role="alert">
	<TriangleAlert size={18} class="mt-0.5 shrink-0 text-amber-700" />
	<div>
		<p class="font-bold">Already fed recently</p>
		{#each duplicates as item (item.animal)}
			<p class="mt-0.5">
				{item.fedBy || 'Someone'} fed {item.animalName}{item.food ? ` ${item.food}` : ''}
				{timeSince(item.fed)}.
			</p>
		{/each}
	</div>
</div>
