<script>
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { BellOff } from 'lucide-svelte';

	let { animals, tanks, muted } = $props();
	let mutedAnimals = $state(untrack(() => [...muted.animals]));
	let mutedTanks = $state(untrack(() => [...muted.tanks]));
	let saved = $state(false);

	let loose = $derived(animals.filter((animal) => !tanks.some((tank) => tank.id === animal.tankId)));

	function setAll(on) {
		mutedAnimals = on ? animals.map((animal) => animal.id) : [];
		mutedTanks = on ? tanks.map((tank) => tank.id) : [];
		saved = false;
	}
</script>

{#snippet animalOption(animal)}
	<label class="flex min-h-11 cursor-pointer items-center gap-3">
		<input type="checkbox" name="animals" value={animal.id} bind:group={mutedAnimals} class="checkbox" />
		<span class="text-stone-800">{animal.name}</span>
	</label>
{/snippet}

<section id="muted" class="card scroll-mt-20">
	<h2 class="flex items-center gap-2 section-title"><BellOff size={19} class="text-emerald-700" /> Muted reminders</h2>
	<p class="mt-1 text-sm text-stone-500">Tick anything you don't want reminders about. This only changes your reminders, on all your devices. Tasks assigned to you still come through.</p>
	<form method="POST" action="?/mutes" onchange={() => (saved = false)} use:enhance={() => async ({ result, update }) => {
		await update({ reset: false });
		saved = result.type === 'success';
	}} class="mt-3 grid gap-3">
		<div class="flex gap-4 text-sm font-bold text-emerald-700">
			<button type="button" class="min-h-11 cursor-pointer hover:underline" onclick={() => setAll(true)}>Mute all</button>
			<button type="button" class="min-h-11 cursor-pointer hover:underline" onclick={() => setAll(false)}>Unmute all</button>
		</div>
		{#each tanks as tank (tank.id)}
			<fieldset class="rounded-xl border border-stone-200 px-3 py-1">
				<legend class="sr-only">{tank.name}</legend>
				<label class="flex min-h-11 cursor-pointer items-center gap-3">
					<input type="checkbox" name="tanks" value={tank.id} bind:group={mutedTanks} class="checkbox" />
					<span>
						<span class="font-semibold text-stone-800">{tank.name}</span>
						<span class="text-sm text-stone-500">· whole tank</span>
					</span>
				</label>
				<!-- A muted tank covers its animals, including any added later. -->
				{#if !mutedTanks.includes(tank.id)}
					<div class="pl-8">
						{#each animals.filter((animal) => animal.tankId === tank.id) as animal (animal.id)}
							{@render animalOption(animal)}
						{/each}
					</div>
				{/if}
			</fieldset>
		{/each}
		{#if loose.length}
			<fieldset class="rounded-xl border border-stone-200 px-3 py-1">
				<legend class="sr-only">Animals without a tank</legend>
				{#each loose as animal (animal.id)}{@render animalOption(animal)}{/each}
			</fieldset>
		{/if}
		<button class="secondary-button">Save</button>
		{#if saved}<p class="text-sm font-semibold text-emerald-700" role="status">Saved.</p>{/if}
	</form>
</section>
