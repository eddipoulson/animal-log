<script>
	import { page } from '$app/stores';
	import { resolve } from '$app/paths';
	import { Utensils, Pencil, Trash2, Plus, Copy, Check } from 'lucide-svelte';
	import { enhance } from '$app/forms';
	import { CARE_LOG_KINDS } from '$lib/care.js';
	import LineChart from '$lib/LineChart.svelte';
	import { formatDateOnly, formatDateTime, localDateKey } from '$lib/dates.js';

	let { data, form } = $props();
	let copiedTagUrl = $state(false);
	let tagUrlError = $state('');
	let logKind = $state('weight');
	let logDay = $state(localDateKey());
	let logGrams = $state(null);
	let logNotes = $state('');
	let weights = $derived(
		data.careLogs
			.filter((log) => log.kind === 'weight')
			.map((log) => ({ t: log.happenedAt, value: log.grams }))
			.reverse()
	);
	let tagUrl = $derived(
		`${$page.url.origin}${resolve('/animals/add-food')}?animalId=${encodeURIComponent(data.id)}`
	);

	function openRemove() {
		document.getElementById('delete-animal').showModal();
	}

	function closeRemove() {
		document.getElementById('delete-animal').close();
	}

	function saveLog() {
		return async ({ result, update }) => {
			await update();
			if (result.type !== 'redirect') return;
			logGrams = null;
			logNotes = '';
		};
	}

	async function copyTagUrl() {
		try {
			await navigator.clipboard.writeText(tagUrl);
			copiedTagUrl = true;
			tagUrlError = '';
		} catch (error) {
			console.error('Failed to copy NFC tag URL:', error);
			copiedTagUrl = false;
			tagUrlError = 'Could not copy the link. Select it above and copy it manually.';
		}
	}
</script>

<svelte:head>
	<title>{data.name}'s Info</title>
</svelte:head>

<div class="mx-auto max-w-xl">
	<!--- MODAL FOR REMOVING ANIMAL -->
	<dialog
		id="delete-animal"
		class="m-auto rounded-2xl border border-stone-200 p-0 shadow-xl backdrop:bg-stone-950/30"
	>
		<div class="w-[min(22rem,calc(100vw-2rem))] p-6">
			<span class="font-lora text-xl font-semibold">Remove {data.name}?</span>
			<p class="mt-2 text-sm text-stone-500">
				This permanently removes this animal and its feeding history.
			</p>
			<form method="POST" action="?/deleteAnimal" class="mt-5 grid grid-cols-2 gap-2">
				<button
					type="submit"
					class="min-h-11 rounded-xl bg-red-600 px-4 text-sm font-bold text-white hover:bg-red-700"
				>
					Remove
				</button>
				<button type="button" class="secondary-button" onclick={closeRemove}> Cancel </button>
			</form>
		</div>
	</dialog>
	<!-------------------------------->
	{#if form?.error}
		<p
			class="mb-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
			role="alert"
		>
			{form.error}
		</p>
	{/if}
	<header class="mb-5 flex items-start justify-between gap-4">
		<div>
			<p class="text-sm font-bold text-emerald-700">Animal profile</p>
			<h1 class="mt-1 font-lora text-3xl font-semibold">{data.name}</h1>
			<p class="mt-1 text-sm text-stone-500">
				{data.quantity > 1 ? `${data.quantity} · ` : ''}{data.description}
				{#if data.habitatName}<span>
						· <a
							class="font-semibold text-emerald-700 hover:underline"
							href={resolve(`/animals/tanks/${data.habitatId}`)}>{data.habitatName}</a
						></span
					>{/if}
			</p>
		</div>
	</header>
	<section class="mb-5 grid grid-cols-3 gap-2">
		<a
			href={resolve(`/animals/add-food?animalId=${encodeURIComponent(data.id)}`)}
			class="primary-button px-2"
		>
			<Utensils size={16} /> Feed
		</a>
		{#if data.household.canEdit}
			<a href={resolve(`/animals/${$page.params.animal}/edit`)} class="secondary-button px-2">
				<Pencil size={16} /> Edit
			</a>
			<button class="secondary-button px-2 text-red-600" onclick={openRemove}>
				<Trash2 size={16} /> Remove
			</button>
		{/if}
	</section>
	<section class="surface mb-5 p-4 sm:p-5">
		<h2 class="font-lora text-xl font-semibold">NFC feeding sticker</h2>
		<p class="mt-1 text-sm text-stone-500">
			Copy this link and write it to an NFC sticker as a URL using an NFC-writing app. Tapping the
			sticker opens a feeding form for {data.name}; it won't log a feeding until you submit the
			form.
		</p>
		<div class="mt-4 flex gap-2">
			<input
				class="field min-w-0"
				type="url"
				readonly
				value={tagUrl}
				aria-label="NFC feeding sticker URL"
				onfocus={(event) => event.currentTarget.select()}
			/>
			<button type="button" class="secondary-button shrink-0 px-3" onclick={copyTagUrl}>
				{#if copiedTagUrl}<Check size={17} /> Copied{:else}<Copy size={17} /> Copy link{/if}
			</button>
		</div>
		{#if tagUrlError}
			<p class="mt-2 text-sm text-red-700" role="alert">{tagUrlError}</p>
		{/if}
	</section>
	<section class="surface mb-5 p-4 sm:p-5">
		<h2 class="font-lora text-xl font-semibold">Health log</h2>
		{#if data.household.canEdit}
			<form method="POST" action="?/addLog" use:enhance={saveLog} class="mt-3 grid grid-cols-2 gap-3">
				<div>
					<label for="kind" class="mb-1.5 block text-sm font-bold text-stone-700"
						>What happened?</label
					>
					<select id="kind" name="kind" class="field" bind:value={logKind}>
						{#each Object.entries(CARE_LOG_KINDS) as [value, label] (value)}<option {value}
								>{label}</option
							>{/each}
					</select>
				</div>
				<div>
					<label for="logDay" class="mb-1.5 block text-sm font-bold text-stone-700">Date</label>
					<input id="logDay" type="date" class="field" bind:value={logDay} required />
					<!-- Midday keeps a calendar date on the same day in every nearby time zone. -->
					<input type="hidden" name="happenedAt" value={`${logDay}T12:00:00.000Z`} />
				</div>
				{#if logKind === 'weight'}
					<div class="col-span-2">
						<label for="grams" class="mb-1.5 block text-sm font-bold text-stone-700"
							>Weight in grams</label
						>
						<input
							id="grams" bind:value={logGrams}
							name="grams"
							type="number"
							min="0.01"
							step="any"
							class="field"
							required
						/>
					</div>
				{/if}
				<div class="col-span-2">
					<label for="logNotes" class="mb-1.5 block text-sm font-bold text-stone-700">Notes</label>
					<textarea
						id="logNotes" bind:value={logNotes}
						name="notes"
						class="field min-h-16 resize-y"
						maxlength="2000"
						placeholder={logKind === 'medication' ? 'Medicine and dose' : 'Optional details'}
					></textarea>
				</div>
				<button class="secondary-button col-span-2"><Plus size={16} /> Add to health log</button>
			</form>
		{/if}
		{#if weights.length > 1}
			<h3 class="mb-2 mt-5 text-sm font-bold text-stone-700">Weight (g)</h3>
			<LineChart points={weights} label="Weight" unit="g" />
		{/if}
		{#if data.careLogs.length}
			<div class="mt-4 divide-y divide-stone-100">
				{#each data.careLogs as log (log.id)}
					<div class="flex items-start justify-between gap-3 py-3">
						<div class="min-w-0">
							<p class="font-bold text-stone-800">
								{CARE_LOG_KINDS[log.kind]}{#if log.kind === 'weight'}&nbsp;· {log.grams} g{/if}
							</p>
							{#if log.notes}<p class="whitespace-pre-line text-sm text-stone-600">
									{log.notes}
								</p>{/if}
							<p class="text-sm text-stone-500">
								{formatDateOnly(log.happenedAt)}{#if log.loggedBy}&nbsp;· {log.loggedBy}{/if}
							</p>
						</div>
						{#if data.household.canEdit}
							<form method="POST" action="?/removeLog" use:enhance>
								<input type="hidden" name="id" value={log.id} />
								<button
									aria-label="Remove health log entry"
									class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600"
									><Trash2 size={16} /></button
								>
							</form>
						{/if}
					</div>
				{/each}
			</div>
		{:else}
			<p class="mt-3 text-sm text-stone-500">
				No weights, sheds, medication or vet visits logged yet.
			</p>
		{/if}
	</section>
	{#if data.feedings.length > 0}
		<div class="surface p-4 sm:p-5">
			<div class="mb-4 flex items-center justify-between">
				<h2 class="font-lora text-xl font-semibold">Feeding history</h2>
				<span class="text-sm text-stone-400"
					>{data.feedingCount > data.feedings.length
						? `Latest ${data.feedings.length} of ${data.feedingCount}`
						: data.feedingCount} entries</span
				>
			</div>
			<section class="flex flex-col divide-y divide-stone-100">
				{#each data.feedings as food (food.id)}
					<div class="flex items-center justify-between gap-3 py-3">
						<div class="flex min-w-0 items-center gap-3">
							<div
								class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"
							>
								<Utensils size={16} />
							</div>
							<div class="min-w-0">
								<p class="truncate font-bold text-stone-800">
									{food.food}{#if food.amount}&nbsp;· {food.amount}{/if}{#if food.refused}<span
											class="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900"
											>Refused</span
										>{/if}
								</p>
								<p class="text-sm text-stone-500">
									{formatDateTime(food.fed)}{#if food.fedBy}&nbsp;· Logged by {food.fedBy}{/if}
								</p>
							</div>
						</div>
						{#if data.household.canEdit}
							<form method="POST" action="?/removeFeeding" use:enhance>
								<input type="hidden" name="id" value={food.id} />
								<button
									type="submit"
									aria-label="Remove feeding"
									class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600"
								>
									<Trash2 size={16} />
								</button>
							</form>
						{/if}
					</div>
				{/each}
			</section>
		</div>
	{:else}
		<div class="surface flex flex-col items-center py-12 text-center">
			<div
				class="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"
			>
				<Utensils size={22} />
			</div>
			<h2 class="font-lora text-xl font-semibold">No feedings yet</h2>
			<p class="mt-1 text-sm text-stone-500">Log the next meal to start the history.</p>
			<a
				href={resolve(`/animals/add-food?animalId=${encodeURIComponent(data.id)}`)}
				class="primary-button mt-5"><Plus size={16} /> Add feeding</a
			>
		</div>
	{/if}
</div>
