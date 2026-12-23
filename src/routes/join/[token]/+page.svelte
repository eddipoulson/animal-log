<script>
	import { resolve } from '$app/paths';
	import { Users } from 'lucide-svelte';
	import { ROLES } from '$lib/care.js';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>Join a household · CritterCare</title>
	<meta name="robots" content="noindex,nofollow" />
	<meta name="referrer" content="same-origin" />
</svelte:head>

<div class="mx-auto flex min-h-[60dvh] max-w-md flex-col justify-center">
	<section class="surface p-6 text-center">
		<Users size={28} class="mx-auto text-emerald-700" />
		{#if data.invite.error}
			<h1 class="mt-3 font-lora text-2xl font-semibold">Invite unavailable</h1>
			<p class="mt-2 text-sm text-stone-500">{data.invite.error} Ask for a new link.</p>
		{:else if data.invite.alreadyMember}
			<h1 class="mt-3 font-lora text-2xl font-semibold">You're already in {data.invite.name}</h1>
			<a href={resolve('/')} class="primary-button mt-5 w-full">Go to your animals</a>
		{:else}
			<h1 class="mt-3 font-lora text-2xl font-semibold">Join {data.invite.name}</h1>
			<p class="mt-2 text-sm text-stone-500">You'll be a {ROLES[data.invite.role].label.toLowerCase()}: {ROLES[data.invite.role].description.toLowerCase()}.</p>
			<form method="POST" class="mt-5 grid gap-4 text-left">
				<div>
					<label for="name" class="mb-1.5 block text-sm font-bold text-stone-700">Your name on care logs</label>
					<input id="name" name="name" class="field" value={data.suggestedName} required maxlength="100" autocomplete="name" />
				</div>
				{#if form?.error}<p class="text-sm text-red-700" role="alert">{form.error}</p>{/if}
				<button class="primary-button">Join household</button>
			</form>
		{/if}
	</section>
</div>
