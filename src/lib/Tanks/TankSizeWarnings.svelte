<script>
	import { TriangleAlert } from 'lucide-svelte';

	let { warnings } = $props();
</script>

{#each warnings as warning (warning.species)}
	<div class="flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="status">
		<TriangleAlert size={20} class="mt-0.5 shrink-0 text-amber-700" />
		<div>
			<p class="font-bold">{warning.species}: this tank may be too {warning.problem}</p>
			<p class="mt-1">
				{warning.count ? `For ${warning.count}, look for` : 'An adult needs'} at least {warning.minimum}. This one is {warning.actual}.
			</p>
			<p class="mt-1 text-xs text-amber-900">
				Guidance from <a href={warning.url} target="_blank" rel="external noreferrer" class="font-semibold underline">{warning.source}</a>. Care guides vary. If it’s still growing, say so in the animal’s settings to hide this.
			</p>
		</div>
	</div>
{/each}
