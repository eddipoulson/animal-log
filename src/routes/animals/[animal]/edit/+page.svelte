<script>
	import AnimalFields from '$lib/Animals/AnimalFields.svelte';
	import ScheduleFields from '$lib/Animals/ScheduleFields.svelte';
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	let formLoading = $state(false);
</script>

<svelte:head>
	<title>Edit {data.animal.name}</title>
</svelte:head>

<div class="mx-auto max-w-xl">
	<header class="mb-5">
		<p class="text-sm font-bold text-emerald-700">Animal settings</p>
		<h1 class="mt-1 font-lora text-3xl font-semibold">Edit {data.animal.name}</h1>
	</header>
	<section class="surface p-5 sm:p-6">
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
				<p class="text-sm text-red-700" role="alert">{form.error}</p>
			{/if}
		</form>
	</section>
</div>
