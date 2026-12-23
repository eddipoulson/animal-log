<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { ChevronRight, PanelsTopLeft, Plus } from 'lucide-svelte';
	import { TANK_KINDS } from '$lib/care.js';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>Tanks and habitats · CritterCare</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col gap-5">
	<header>
		<p class="text-sm font-bold text-emerald-700">Organize care</p>
		<h1 class="mt-1 font-lora text-3xl font-semibold">Tanks & habitats</h1>
		<p class="mt-1 text-sm text-stone-500">Open a tank to log readings, feed everything in it, or set up maintenance.</p>
	</header>

	<section class="grid gap-3">
		{#each data.habitats as habitat (habitat.id)}
			<a href={resolve(`/animals/tanks/${habitat.id}`)} class="surface flex items-center gap-4 p-4 transition hover:-translate-y-0.5">
				{#if habitat.photo}
					<img src={`${resolve(`/animals/tanks/${habitat.id}/photo`)}?v=${habitat.photo}`} alt="" class="h-14 w-14 shrink-0 rounded-xl object-cover" />
				{:else}
					<span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><PanelsTopLeft size={24} /></span>
				{/if}
				<span class="min-w-0 flex-1">
					<strong class="block truncate text-stone-900">{habitat.name}</strong>
					<span class="block text-sm text-stone-500">
						{[TANK_KINDS[habitat.kind], habitat.size].filter(Boolean).join(' · ') || 'Type not set'}
					</span>
					<span class="block text-sm text-stone-500">{habitat.groupCount} animal {habitat.groupCount === 1 ? 'group' : 'groups'}</span>
				</span>
				<ChevronRight size={18} class="shrink-0 text-stone-400" />
			</a>
		{:else}
			<div class="surface flex flex-col items-center px-6 py-10 text-center">
				<PanelsTopLeft size={28} class="mb-3 text-emerald-700" />
				<p class="font-semibold text-stone-800">No tanks yet</p>
				<p class="mt-1 text-sm text-stone-500">Create a tank, then assign animal groups to it.</p>
			</div>
		{/each}
	</section>

	{#if data.household.canEdit}
		<section class="surface p-4 sm:p-5">
			<h2 class="mb-4 font-lora text-xl font-semibold">Add a tank</h2>
			<form method="POST" action="?/add" use:enhance class="grid gap-3 sm:grid-cols-2">
				<div class="sm:col-span-2">
					<label for="name" class="mb-1.5 block text-sm font-bold text-stone-700">Tank name</label>
					<input id="name" name="name" class="field" placeholder="e.g. Living room terrarium" required maxlength="100" />
				</div>
				<div>
					<label for="kind" class="mb-1.5 block text-sm font-bold text-stone-700">Type</label>
					<select id="kind" name="kind" class="field">
						{#each Object.entries(TANK_KINDS) as [value, label] (value)}<option {value}>{label}</option>{/each}
					</select>
				</div>
				<div>
					<label for="size" class="mb-1.5 block text-sm font-bold text-stone-700">Size <span class="font-normal text-stone-400">· optional</span></label>
					<input id="size" name="size" class="field" placeholder="e.g. 20 gallons" maxlength="100" />
				</div>
				{#if form?.error}<p class="text-sm text-red-700 sm:col-span-2" role="alert">{form.error}</p>{/if}
				<button class="primary-button sm:col-span-2"><Plus size={17} /> Add tank</button>
			</form>
		</section>
	{/if}
</div>
