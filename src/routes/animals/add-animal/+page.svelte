<script>
	import AnimalFields from '$lib/Animals/AnimalFields.svelte';
	import ScheduleFields from '$lib/Animals/ScheduleFields.svelte';
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let formLoading = $state(false);
</script>

<svelte:head>
	<title>Add an animal</title>
</svelte:head>

<div class="mx-auto max-w-xl">
	<header class="mb-5">
		<h1 class="font-lora text-3xl font-semibold">Add an animal</h1>
	</header>
	<section class="surface p-5 sm:p-6">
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
			<button type="submit" class="primary-button w-full" disabled={formLoading}>
				{formLoading ? 'Adding animal...' : 'Add animal'}
			</button>
			{#if form?.error}
				<p class="text-sm text-red-700" role="alert">{form.error}</p>
			{/if}
		</form>
	</section>
</div>
