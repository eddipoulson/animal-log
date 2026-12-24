<script>
	import PageHeader from '$lib/PageHeader.svelte';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { Ban, Check, Copy, Link2, ShieldCheck, Trash2 } from 'lucide-svelte';
	import { formatDateOnly, formatDateTime } from '$lib/dates.js';

	let { data, form } = $props();
	let copied = $state(false);
	let days = $state(7);
	let until = $derived(
		Number.isInteger(days) && days >= 1 && days <= 90
			? formatDateOnly(new Date(Date.now() + days * 24 * 60 * 60 * 1000))
			: ''
	);

	let endedCount = $derived(data.shares.filter((share) => share.revoked || share.expired).length);

	async function copyLink() {
		await navigator.clipboard.writeText(form.shareUrl);
		copied = true;
	}
</script>

<svelte:head>
	<title>Share care access · CritterCare</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col gap-5">
	<PageHeader title="Share a care link">A helper can log care for the animals you choose without creating an account.</PageHeader>

	<div class="flex gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
		<ShieldCheck size={20} class="mt-0.5 shrink-0 text-emerald-700" />
		<p>Links last from 1 to 90 days, and you can revoke one at any time. The visitor's name is saved with each feeding or task they log.</p>
	</div>

	<section class="card">
		<h2 class="mb-1 section-title">Create a new link</h2>
		<p class="mb-4 text-sm text-stone-500">The link shows only the animals you select, plus tasks for the tanks they live in.</p>
		{#if data.animals.length}
			<form method="POST" action="?/create" use:enhance={() => {
				copied = false;
				return ({ update }) => update({ reset: false });
			}} class="grid gap-4">
				<fieldset class="grid gap-2">
					<legend class="mb-1 text-sm font-bold text-stone-700">Animals</legend>
					{#each data.animals as animal (animal.id)}
						<label class="flex cursor-pointer items-start gap-3 rounded-xl border border-stone-200 p-3 transition-colors hover:border-emerald-300 hover:bg-emerald-50/50">
							<input type="checkbox" name="animals" value={animal.id} class="checkbox" />
							<span>
								<span class="block font-semibold text-stone-800">{animal.name}</span>
								<span class="block text-sm text-stone-500">{animal.habitatName ? `${animal.habitatName} · ` : ''}{animal.description}</span>
							</span>
						</label>
					{/each}
				</fieldset>
				<div>
					<label for="days" class="mb-1.5 block text-sm font-bold text-stone-700">How many days should it work?</label>
					<input id="days" name="days" type="number" inputmode="numeric" min="1" max="90" step="1" bind:value={days} class="field" required />
					<p class="mt-1.5 text-xs text-stone-500">
						{#if until}Works until {until}. {/if}
						For more than 90 days, <a href={resolve('/animals/household')} class="font-semibold text-emerald-700 hover:underline">invite them to your household</a> as a feeder.
					</p>
				</div>
				<div>
					<label for="permission" class="mb-1.5 block text-sm font-bold text-stone-700">Visitor permissions</label>
					<select id="permission" name="permission" class="field">
						<option value="feeding_and_tasks">Log feedings and complete tasks</option>
						<option value="feeding_only">Log feedings only</option>
						<option value="view_only">View only</option>
					</select>
				</div>
				{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
				<button type="submit" class="primary-button w-full"><Link2 size={17} /> Create link</button>
			</form>
		{:else}
			<div class="rounded-xl bg-stone-50 p-4 text-sm text-stone-500">
				Add at least one animal before creating a care link.
			</div>
		{/if}

		{#if form?.shareUrl}
			<div class="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
				<p class="mb-2 text-sm font-bold text-emerald-900">Link created — copy it now</p>
				<p class="mb-3 text-xs text-emerald-800">For your privacy, the link is shown only once. If you lose it, revoke it and create another.</p>
				<div class="flex gap-2">
					<input aria-label="Share link" class="field min-w-0" readonly value={form.shareUrl} />
					<button type="button" class="secondary-button" onclick={copyLink} aria-label="Copy share link">
						{#if copied}<Check size={17} />{:else}<Copy size={17} />{/if}
					</button>
				</div>
			</div>
		{/if}
	</section>

	<section class="grid gap-3">
		<div class="flex min-h-11 items-center justify-between gap-3">
			<h2 class="section-title">Your links</h2>
			{#if endedCount > 1}
				<form method="POST" action="?/remove" use:enhance>
					<button class="secondary-button"><Trash2 size={16} /> Clear {endedCount} old links</button>
				</form>
			{/if}
		</div>
		{#if data.shares.length}
			{#each data.shares as share (share.id)}
				<article class="card flex items-start justify-between gap-3">
					<div>
						<p class="font-semibold text-stone-800">{share.groups.join(', ')}</p>
						<p class="mt-1 text-sm text-stone-500">
							{share.permission === 'view_only' ? 'View only' : share.permission === 'feeding_only' ? 'Feedings only' : 'Feedings and tasks'}
							· expires {formatDateTime(share.expiresAt)}
						</p>
						{#if share.revoked}
							<span class="mt-2 inline-block rounded-full bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-500">Revoked</span>
						{:else if share.expired}
							<span class="mt-2 inline-block rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">Expired</span>
						{:else}
							<span class="mt-2 inline-block rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Active</span>
						{/if}
					</div>
					{#if !share.revoked && !share.expired}
						<form method="POST" action="?/revoke" use:enhance onsubmit={(event) => {
							if (!confirm('Revoke this care link now? Anyone using it will lose access.')) event.preventDefault();
						}}>
							<input type="hidden" name="id" value={share.id} />
							<button type="submit" class="icon-button" aria-label="Revoke care link" title="Revoke"><Ban size={16} /></button>
						</form>
					{:else}
						<form method="POST" action="?/remove" use:enhance>
							<input type="hidden" name="id" value={share.id} />
							<button type="submit" class="icon-button" aria-label="Remove old care link" title="Remove"><Trash2 size={16} /></button>
						</form>
					{/if}
				</article>
			{/each}
		{:else}
			<div class="empty-state text-sm text-stone-500">You haven't created a care link yet.</div>
		{/if}
	</section>
</div>
