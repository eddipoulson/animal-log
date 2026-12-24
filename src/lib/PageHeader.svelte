<script>
	let { title, above, children, actions } = $props();
</script>

<header class="flex flex-wrap items-start justify-between gap-x-4 gap-y-4">
	<div class="min-w-0 flex-1 basis-48">
		{@render above?.()}
		<h1 class="page-title">{title}</h1>
		{#if children}<div class="mt-1 text-sm text-stone-500">{@render children()}</div>{/if}
	</div>
	{@render actions?.()}
</header>
