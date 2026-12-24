<script>
	import { Plus } from 'lucide-svelte';

	let { label, adding = $bindable(false) } = $props();
</script>

<button type="button" class="{adding ? 'secondary-button' : 'primary-button'} shrink-0" onclick={() => (adding = !adding)}>
	{#if adding}Cancel{:else}<Plus size={17} /> {label}{/if}
</button>
