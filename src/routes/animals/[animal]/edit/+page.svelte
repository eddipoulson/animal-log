<script>
	import PageHeader from '$lib/PageHeader.svelte';
	import AnimalFields from '$lib/Animals/AnimalFields.svelte';
	import NfcSticker from '$lib/Animals/NfcSticker.svelte';
	import ScheduleFields from '$lib/Animals/ScheduleFields.svelte';
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	let formLoading = $state(false);
</script>

<svelte:head>
	<title>Edit {data.animal.name}</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col gap-5">
	<PageHeader title={`Edit ${data.animal.name}`} />
	<section class="card">
		<form
			method="post"
			action="?/edit"
			class="flex flex-col gap-5"
			use:enhance={() => {
				formLoading = true;
				return ({ update }) => update().finally(() => (formLoading = false));
			}}
		>
			<AnimalFields animal={data.animal} habitats={data.habitats} tempUnit={data.household.tempUnit} loading={formLoading} />
			<ScheduleFields loading={formLoading} selectedDays={data.animal.dates} feedEvery={data.animal.feedEvery} />
			<button type="submit" class="primary-button w-full" disabled={formLoading}>
				{formLoading ? 'Saving...' : `Update ${data.animal.name}`}
			</button>
			{#if form?.error}
				<p class="error" role="alert">{form.error}</p>
			{/if}
		</form>
	</section>
	<NfcSticker animal={data.animal} />
</div>
