<script>
	import { enhance } from '$app/forms';
	import { clearAfterSave } from '$lib/forms.js';
	import { page } from '$app/stores';
	import { resolve } from '$app/paths';
	import { Check, Copy, Plus, Trash2, TriangleAlert, Utensils } from 'lucide-svelte';
	import {
		maintenanceFor,
		METRICS,
		metricsFor,
		metricUnit,
		rangeStatus,
		repeatLabel,
		TANK_KINDS
	} from '$lib/care.js';
	import DuplicateWarning from '$lib/DuplicateWarning.svelte';
	import LineChart from '$lib/LineChart.svelte';
	import TankSizeFields from '$lib/Tanks/TankSizeFields.svelte';
	import TankSizeWarnings from '$lib/Tanks/TankSizeWarnings.svelte';
	import { describeTankSize, tankWarnings, usesMetric } from '$lib/species.js';
	import { formatDateOnly, formatDateTime, timeSince } from '$lib/dates.js';

	let { data, form } = $props();
	let copied = $state(false);
	let resizing = $state(false);
	let editing = $state(false);

	let tank = $derived(data.tank);
	let metric = $derived(usesMetric(data.household.tempUnit));
	let sizeWarnings = $derived(tankWarnings(tank, data.animals, metric));
	let unitFor = $derived((metric) => metricUnit(metric, data.household.tempUnit));
	let metrics = $derived(
		metricsFor(tank.kind).map((key) => {
			const readings = data.readings.filter((reading) => reading.metric === key);
			return {
				key,
				label: METRICS[key].label,
				unit: unitFor(key),
				target: tank.targets[key],
				latest: readings[0],
				status: readings.length ? rangeStatus(readings[0].value, tank.targets[key]) : 'ok',
				points: readings.map((reading) => ({ t: reading.takenAt, value: reading.value })).reverse()
			};
		})
	);
	let recorded = $derived(metrics.filter((metric) => metric.latest));
	let suggestions = $derived(
		maintenanceFor(tank.kind).filter(
			(preset) => !data.tasks.some((task) => task.title === preset.title)
		)
	);
	let tagUrl = $derived(`${$page.url.origin}${resolve(`/animals/tanks/${tank.id}`)}`);

	function rangeText({ target, unit }) {
		if (!target) return 'No target set';
		const suffix = unit ? ` ${unit}` : '';
		if (target.min == null) return `Target: up to ${target.max}${suffix}`;
		if (target.max == null) return `Target: at least ${target.min}${suffix}`;
		return `Target: ${target.min}–${target.max}${suffix}`;
	}

	// Phone photos are often bigger than hosting upload limits, so shrink them first.
	async function shrinkPhoto(event) {
		const input = event.currentTarget;
		const file = input.files?.[0];
		if (!file) return;
		resizing = true;
		try {
			const bitmap = await createImageBitmap(file);
			const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(bitmap.width * scale);
			canvas.height = Math.round(bitmap.height * scale);
			canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
			const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
			const files = new DataTransfer();
			files.items.add(new File([blob], 'tank.jpg', { type: 'image/jpeg' }));
			input.files = files.files;
		} catch (error) {
			// Leave the original in place; the server checks its type and size.
			console.warn('Could not resize the photo:', error);
		} finally {
			resizing = false;
		}
	}

	async function copyTagUrl() {
		try {
			await navigator.clipboard.writeText(tagUrl);
			copied = true;
		} catch (error) {
			console.error('Failed to copy tank URL:', error);
		}
	}
</script>

<svelte:head>
	<title>{tank.name} · CritterCare</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col gap-5">
	<header>
		<a href={resolve('/animals/tanks')} class="text-sm font-bold text-emerald-700 hover:underline">Tanks</a>
		<h1 class="mt-1 font-lora text-3xl font-semibold">{tank.name}</h1>
		<p class="mt-1 text-sm text-stone-500">{[TANK_KINDS[tank.kind], describeTankSize(tank, metric)].filter(Boolean).join(' · ')}</p>
		{#if tank.notes}<p class="mt-2 whitespace-pre-line text-sm text-stone-600">{tank.notes}</p>{/if}
	</header>
	<TankSizeWarnings warnings={sizeWarnings} />
	{#if tank.photo}
		<img src={`${resolve(`/animals/tanks/${tank.id}/photo`)}?v=${tank.photo}`} alt={tank.name} class="max-h-80 w-full rounded-2xl object-cover" />
	{/if}

	<section class="surface p-4 sm:p-5">
		<h2 class="font-lora text-xl font-semibold">Conditions</h2>
		{#if recorded.length}
			<div class="mt-3 divide-y divide-stone-100">
				{#each recorded as metric (metric.key)}
					<div class="py-4 first:pt-0">
						<div class="flex items-start justify-between gap-3">
							<div>
								<h3 class="text-sm font-bold text-stone-700">{metric.label}</h3>
								<p class="text-xs text-stone-500">{rangeText(metric)}</p>
							</div>
							<div class="text-right">
								<p class="text-xl font-bold text-stone-900">{metric.latest.value}{metric.unit ? ` ${metric.unit}` : ''}</p>
								{#if metric.status !== 'ok'}
									<p class="inline-flex items-center gap-1 text-xs font-bold text-red-700"><TriangleAlert size={13} /> Too {metric.status}</p>
								{:else}
									<p class="text-xs text-stone-500">{timeSince(metric.latest.takenAt)}</p>
								{/if}
							</div>
						</div>
						{#if metric.points.length > 1}
							<div class="mt-2"><LineChart points={metric.points} target={metric.target} label={metric.label} unit={metric.unit} /></div>
						{/if}
					</div>
				{/each}
			</div>
			<details class="mt-2 text-sm">
				<summary class="cursor-pointer font-bold text-emerald-700">All readings</summary>
				<div class="mt-2 max-h-72 divide-y divide-stone-100 overflow-y-auto">
					{#each data.readings as reading (reading.id)}
						<div class="flex items-center justify-between gap-3 py-2">
							<p class="text-stone-600">
								<strong class="text-stone-900">{METRICS[reading.metric].label} {reading.value} {unitFor(reading.metric)}</strong>
								· {formatDateTime(reading.takenAt)}{#if reading.loggedBy}&nbsp;· {reading.loggedBy}{/if}
							</p>
							{#if data.household.canEdit}
								<form method="POST" action="?/removeReading" use:enhance>
									<input type="hidden" name="id" value={reading.id} />
									<button aria-label="Remove reading" class="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
								</form>
							{/if}
						</div>
					{/each}
				</div>
			</details>
		{:else}
			<p class="mt-1 text-sm text-stone-500">No readings yet. Fill in whichever ones you measured.</p>
		{/if}
		<form method="POST" action="?/addReadings" use:enhance={clearAfterSave} class="mt-4 grid grid-cols-2 gap-3 border-t border-stone-100 pt-4 sm:grid-cols-3">
			{#each metrics as metric (metric.key)}
				<div>
					<label for={metric.key} class="mb-1.5 block text-sm font-bold text-stone-700">{metric.label}{metric.unit ? ` (${metric.unit})` : ''}</label>
					<input id={metric.key} name={metric.key} type="number" step="any" inputmode="decimal" class="field" />
				</div>
			{/each}
			{#if form?.readingError}<p class="col-span-full text-sm text-red-700" role="alert">{form.readingError}</p>{/if}
			<button class="primary-button col-span-full"><Plus size={16} /> Log readings</button>
		</form>
	</section>

	<section class="surface p-4 sm:p-5">
		<h2 class="font-lora text-xl font-semibold">Animals</h2>
		{#if data.animals.length}
			<form method="POST" action="?/feed" use:enhance={clearAfterSave} class="mt-3 grid gap-3">
				{#each data.animals as animal (animal.id)}
					<div class="flex items-center gap-3 rounded-xl border border-stone-200 p-3">
						<input type="checkbox" name="animals" value={animal.id} checked defaultChecked aria-label={`Feed ${animal.name}`} class="h-4 w-4 accent-emerald-700" />
						<div class="min-w-0 flex-1">
							<a href={resolve(`/animals/${animal.id}`)} class="font-semibold text-stone-800 hover:text-emerald-800 hover:underline">{animal.name}</a>
							<p class="text-sm text-stone-500">
								{animal.quantity > 1 ? `${animal.quantity} · ` : ''}{animal.lastFed ? `${animal.lastFood || 'Fed'} · ${timeSince(animal.lastFed)}` : 'No feeds logged'}
							</p>
						</div>
					</div>
				{/each}
				<div class="grid grid-cols-2 gap-3">
					<div>
						<label for="food" class="mb-1.5 block text-sm font-bold text-stone-700">Food</label>
						<input id="food" name="food" class="field" required maxlength="200" />
					</div>
					<div>
						<label for="amount" class="mb-1.5 block text-sm font-bold text-stone-700">Amount each</label>
						<input id="amount" name="amount" class="field" maxlength="100" placeholder="Optional" />
					</div>
				</div>
				{#if form?.feedError}<p class="text-sm text-red-700" role="alert">{form.feedError}</p>{/if}
				{#if form?.duplicates?.length}
					<DuplicateWarning duplicates={form.duplicates} />
					<input type="hidden" name="confirm" value={form.confirm} />
				{/if}
				<button class="primary-button"><Utensils size={16} /> {form?.duplicates?.length ? 'Log it anyway' : 'Feed selected'}</button>
			</form>
		{:else}
			<p class="mt-1 text-sm text-stone-500">Nothing lives here yet. Choose this tank when you add or edit an animal.</p>
		{/if}
	</section>

	<section class="surface p-4 sm:p-5">
		<div class="flex items-center justify-between">
			<h2 class="font-lora text-xl font-semibold">Maintenance</h2>
			<a href={resolve('/animals/tasks')} class="text-sm font-bold text-emerald-700 hover:underline">All tasks</a>
		</div>
		{#if data.tasks.length}
			<ul class="mt-2 divide-y divide-stone-100">
				{#each data.tasks as task (task.id)}
					<li class="py-2.5">
						<p class="font-semibold text-stone-800">{task.title}</p>
						<p class="text-sm text-stone-500">{[task.dueDate && `Due ${formatDateOnly(task.dueDate)}`, task.repeatEvery > 0 && repeatLabel(task.repeatEvery)].filter(Boolean).join(' · ') || 'No due date'}</p>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="mt-1 text-sm text-stone-500">Nothing scheduled for this tank.</p>
		{/if}
		{#if data.household.canEdit && suggestions.length}
			<p class="mb-2 mt-4 text-sm font-bold text-stone-700">Add a repeating task</p>
			<form method="POST" action="?/addMaintenance" use:enhance class="flex flex-wrap gap-2">
				{#each suggestions as preset (preset.title)}
					<button name="title" value={preset.title} class="secondary-button min-h-10 px-3 text-xs"><Plus size={14} /> {preset.title} · {repeatLabel(preset.every).toLowerCase()}</button>
				{/each}
			</form>
		{/if}
		{#if form?.taskError}<p class="mt-2 text-sm text-red-700" role="alert">{form.taskError}</p>{/if}
	</section>

	<section class="surface p-4 sm:p-5">
		<h2 class="font-lora text-xl font-semibold">NFC tank sticker</h2>
		<p class="mt-1 text-sm text-stone-500">Write this link to an NFC sticker to open this page with a tap.</p>
		<div class="mt-3 flex gap-2">
			<input class="field min-w-0" type="url" readonly value={tagUrl} aria-label="NFC tank sticker URL" onfocus={(event) => event.currentTarget.select()} />
			<button type="button" class="secondary-button shrink-0 px-3" onclick={copyTagUrl}>
				{#if copied}<Check size={17} /> Copied{:else}<Copy size={17} /> Copy{/if}
			</button>
		</div>
	</section>

	{#if data.household.canEdit}
		<details class="surface p-4 sm:p-5" bind:open={editing}>
			<summary class="cursor-pointer font-lora text-xl font-semibold">Edit tank</summary>
			<form method="POST" action="?/edit" enctype="multipart/form-data" use:enhance={() => async ({ result, update }) => {
				await update({ reset: false });
				if (result.type === 'redirect') editing = false;
			}} class="mt-4 grid gap-4 sm:grid-cols-2">
				<div class="sm:col-span-2">
					<label for="name" class="mb-1.5 block text-sm font-bold text-stone-700">Name</label>
					<input id="name" name="name" class="field" value={tank.name} required maxlength="100" />
				</div>
				<div class="sm:col-span-2">
					<label for="kind" class="mb-1.5 block text-sm font-bold text-stone-700">Type</label>
					<select id="kind" name="kind" class="field" value={tank.kind}>
						{#each Object.entries(TANK_KINDS) as [value, label] (value)}<option {value}>{label}</option>{/each}
					</select>
				</div>
				<TankSizeFields {tank} tempUnit={data.household.tempUnit} />
				<div class="sm:col-span-2">
					<label for="notes" class="mb-1.5 block text-sm font-bold text-stone-700">Notes</label>
					<textarea id="notes" name="notes" class="field min-h-20 resize-y" value={tank.notes}></textarea>
				</div>
				<div class="sm:col-span-2">
					<label for="photo" class="mb-1.5 block text-sm font-bold text-stone-700">{tank.photo ? 'Replace photo' : 'Photo'}</label>
					<input id="photo" name="photo" type="file" accept="image/*" class="field text-sm" onchange={shrinkPhoto} />
				</div>
				<fieldset class="grid gap-2 sm:col-span-2">
					<legend class="mb-1 text-sm font-bold text-stone-700">Target ranges</legend>
					{#each metrics as metric (metric.key)}
						<div class="grid grid-cols-[1fr_5.5rem_5.5rem] items-center gap-2">
							<span class="text-sm text-stone-700">{metric.label}{metric.unit ? ` (${metric.unit})` : ''}</span>
							<input name={`${metric.key}-min`} aria-label={`${metric.label} minimum`} type="number" step="any" class="field px-2 py-2" placeholder="Min" value={metric.target?.min ?? ''} />
							<input name={`${metric.key}-max`} aria-label={`${metric.label} maximum`} type="number" step="any" class="field px-2 py-2" placeholder="Max" value={metric.target?.max ?? ''} />
						</div>
					{/each}
				</fieldset>
				{#if form?.editError}<p class="text-sm text-red-700 sm:col-span-2" role="alert">{form.editError}</p>{/if}
				<button class="primary-button sm:col-span-2" disabled={resizing}>{resizing ? 'Preparing photo...' : 'Save tank'}</button>
			</form>
			<form method="POST" action="?/remove" class="mt-3" onsubmit={(event) => {
				if (!confirm(`Remove ${tank.name} and its readings? Its animals stay in your household, unassigned.`)) event.preventDefault();
			}}>
				<button class="secondary-button w-full text-red-600"><Trash2 size={16} /> Remove tank</button>
			</form>
		</details>
	{/if}
</div>
