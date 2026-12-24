<script>
	import { page } from '$app/stores';
	import { resolve } from '$app/paths';
	import { activeItem } from '$lib/nav.js';

	let path = $derived($page.url.pathname);
	let tabs = $derived(
		(activeItem(path)?.tabs ?? []).filter((tab) => !tab.editorOnly || $page.data.household?.canEdit)
	);
	// Only on the pages the tabs lead to, not on a single animal or tank.
	let visible = $derived($page.data.user && tabs.length > 1 && tabs.some((tab) => tab.href === path));
</script>

{#if visible}
	<nav class="mx-auto mb-5 flex max-w-xl gap-1 rounded-2xl bg-stone-200/60 p-1" aria-label="Section">
		{#each tabs as tab (tab.href)}
			<a
				href={resolve(tab.href)}
				aria-current={tab.href === path ? 'page' : undefined}
				class="flex min-h-11 flex-1 items-center justify-center rounded-xl px-2 text-center text-sm font-bold transition-colors {tab.href === path
					? 'bg-white text-emerald-800 shadow-sm'
					: 'text-stone-600 hover:text-stone-900'}"
			>
				{tab.label}
			</a>
		{/each}
	</nav>
{/if}
