<script>
	import PageHeader from '$lib/PageHeader.svelte';
	import AnimalFields from '$lib/Animals/AnimalFields.svelte';
	import ScheduleFields from '$lib/Animals/ScheduleFields.svelte';
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let formLoading = $state(false);
</script>

<svelte:head>
	<title>Add an animal</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col gap-5">
	<PageHeader title="Add an animal" />
	<section class="card">
		<form
			method="post"
			action="?/add"
			class="flex flex-col gap-5"
			use:enhance={() => {
				formLoading = true;
				return ({ update }) => update().finally(() => (formLoading = false));
			}}
		>
			<div>
				<label for="name" class="mb-1.5 block text-sm font-bold text-stone-700">Name</label>
				<input id="name" name="name" type="text" placeholder="e.g. Pickle" class="field" required disabled={formLoading} />
			</div>
			<AnimalFields habitats={data.habitats} tempUnit={data.household.tempUnit} loading={formLoading} />
			<ScheduleFields loading={formLoading} />
			<label class="flex items-start gap-3 text-sm text-stone-700">
				<input type="checkbox" name="sticker" class="mt-0.5 checkbox" disabled={formLoading} />
				<span><strong class="block text-stone-800">Set up an NFC sticker</strong>Tap your phone on it to open this animal's feeding form. You'll get the link after saving.</span>
			</label>
			<button type="submit" class="primary-button w-full" disabled={formLoading}>
				{formLoading ? 'Adding animal...' : 'Add animal'}
			</button>
			{#if form?.error}
				<p class="error" role="alert">{form.error}</p>
			{/if}
		</form>
	</section>
</div>
