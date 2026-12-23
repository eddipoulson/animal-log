<script>
	import { tick } from 'svelte';
	import { Check, ChevronDown } from 'lucide-svelte';
	import { SPECIES_NAMES } from '$lib/species.js';

	// Suggests species but accepts anything. Opening always shows the whole list; it only
	// narrows once you type, so changing your mind doesn't mean clearing the field first.
	let { value = $bindable(''), loading } = $props();
	let open = $state(false);
	let typed = $state(false);
	let active = $state(-1);
	let input;
	let list = $state();

	let options = $derived(
		typed
			? SPECIES_NAMES.filter((name) => name.toLowerCase().includes(value.trim().toLowerCase()))
			: SPECIES_NAMES
	);
	let showing = $derived(open && options.length > 0);

	async function show() {
		open = true;
		typed = false;
		active = SPECIES_NAMES.indexOf(value);
		await reveal('center');
	}

	async function reveal(block = 'nearest') {
		await tick();
		const option = list?.children[active];
		if (!option) return;
		// Not scrollIntoView, which would also move the page.
		const above = option.offsetTop - list.scrollTop;
		if (block === 'center') list.scrollTop = option.offsetTop - list.clientHeight / 2;
		else if (above < 0) list.scrollTop = option.offsetTop;
		else if (above + option.offsetHeight > list.clientHeight) {
			list.scrollTop = option.offsetTop + option.offsetHeight - list.clientHeight;
		}
	}

	function choose(name) {
		value = name;
		open = false;
	}

	function onkeydown(event) {
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			if (!showing) return show();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			active = active < 0 && step < 0 ? options.length - 1 : (active + step + options.length) % options.length;
			reveal();
		} else if (event.key === 'Enter' && showing && active >= 0) {
			event.preventDefault();
			choose(options[active]);
		} else if (event.key === 'Escape' && open) {
			event.preventDefault();
			open = false;
		}
	}
</script>

<div class="relative" onfocusout={(event) => {
	if (!event.currentTarget.contains(event.relatedTarget)) open = false;
}}>
	<input
		bind:this={input}
		bind:value
		id="description"
		name="description"
		type="text"
		role="combobox"
		autocomplete="off"
		aria-autocomplete="list"
		aria-expanded={showing}
		aria-controls="species-list"
		aria-activedescendant={showing && active >= 0 ? `species-${active}` : undefined}
		placeholder="Pick one or type your own"
		class="field pr-12"
		required
		disabled={loading}
		onclick={() => {
			if (!open) input.select();
			show();
		}}
		oninput={() => {
			open = true;
			typed = true;
			active = -1;
		}}
		{onkeydown}
	/>
	<button
		type="button"
		tabindex="-1"
		aria-label={showing ? 'Hide species' : 'Show all species'}
		class="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-stone-500"
		disabled={loading}
		onmousedown={(event) => event.preventDefault()}
		onclick={() => {
			if (showing) {
				open = false;
				return;
			}
			open = false;
			input.focus();
			show();
		}}
	>
		<ChevronDown size={18} class={['transition-transform', showing && 'rotate-180']} />
	</button>
	{#if showing}
		<ul bind:this={list} id="species-list" role="listbox" aria-label="Species" class="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto overscroll-contain rounded-xl border border-stone-200 bg-white p-1 shadow-xl">
			{#each options as name, index (name)}
				<!-- Keyboard use goes through the input, as the combobox pattern expects. -->
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<li
					id={`species-${index}`}
					role="option"
					aria-selected={name === value}
					class={['flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold', index === active ? 'bg-emerald-50 text-emerald-900' : 'text-stone-700 hover:bg-stone-50']}
					onmousedown={(event) => event.preventDefault()}
					onclick={() => choose(name)}
				>
					<span class="flex-1">{name}</span>
					{#if name === value}<Check size={16} class="text-emerald-700" />{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>
