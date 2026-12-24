<script>
	import { page } from '$app/stores';
	import { PawPrint } from 'lucide-svelte';
	import { resolve } from '$app/paths';
	import { activeItem, NAV } from '$lib/nav.js';

	let active = $derived(activeItem($page.url.pathname));
</script>

{#if $page.data?.user}
	<header class="sticky top-0 z-40 hidden border-b border-stone-200/80 bg-white/90 backdrop-blur sm:block">
		<nav class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6" aria-label="Main navigation">
			<a href={resolve('/')} class="flex shrink-0 items-center gap-2 font-lora text-lg font-bold text-stone-900">
				<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
					<PawPrint size={20} />
				</span>
				<span class="hidden md:inline">CritterCare</span>
			</a>
			<div class="flex h-full items-center gap-1">
				{#each NAV as link (link.href)}
					{@const Icon = link.icon}
					<a
						href={resolve(link.href)}
						aria-current={link === active ? 'page' : undefined}
						class="flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors {link === active
							? 'bg-emerald-50 text-emerald-800'
							: 'text-stone-500 hover:bg-stone-50 hover:text-stone-900'}"
					>
						<Icon size={17} strokeWidth={link === active ? 2.5 : 2} />
						{link.label}
					</a>
				{/each}
			</div>
		</nav>
	</header>

	<nav
		class="fixed bottom-0 left-0 right-0 z-40 border-t border-stone-200/90 bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur sm:hidden"
		aria-label="Main navigation"
	>
		<div class="mx-auto grid max-w-xl grid-cols-5">
			{#each NAV as link (link.href)}
				{@const Icon = link.icon}
				<a
					href={resolve(link.href)}
					aria-current={link === active ? 'page' : undefined}
					class="flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-1.5 transition-colors active:scale-95 {link === active
						? 'bg-emerald-50 text-emerald-800'
						: 'text-stone-500 hover:bg-stone-50 hover:text-stone-700'}"
				>
					<Icon size={20} strokeWidth={link === active ? 2.5 : 1.75} />
					<span class="text-[11px] font-semibold">{link.label}</span>
				</a>
			{/each}
		</div>
	</nav>
{/if}
