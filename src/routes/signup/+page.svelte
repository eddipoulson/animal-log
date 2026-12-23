<script>
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';

	let { data, form } = $props();
	let joining = $derived(data.next.startsWith('/join/'));
</script>

<svelte:head>
	<title>Create an account · CritterCare</title>
	<meta name="referrer" content="same-origin" />
</svelte:head>

<div class="mx-auto flex min-h-[70dvh] max-w-md flex-col justify-center py-8">
	<hgroup class="mb-7 text-center">
		<p class="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-emerald-700">CritterCare</p>
		<h1 class="font-lora text-4xl font-semibold tracking-tight text-stone-900">Create an account</h1>
		<p class="mt-2 text-stone-500">{joining ? "You'll join the household right after this." : 'Keep every feeding and schedule in one place.'}</p>
	</hgroup>
	<form method="post" class="surface flex flex-col gap-4 p-5 sm:p-6" use:enhance>
		{#if form?.error}
			<p class="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{form.error}</p>
		{/if}
		<input type="hidden" name="next" value={data.next} />
		<div>
			<label for="name" class="mb-1.5 block text-sm font-bold text-stone-700">Name</label>
			<input id="name" name="name" class="field" value={form?.name ?? ''} autocomplete="name" maxlength="100" required />
		</div>
		<div>
			<label for="email" class="mb-1.5 block text-sm font-bold text-stone-700">Email</label>
			<input id="email" type="email" name="email" class="field" value={form?.email ?? ''} placeholder="you@example.com" autocomplete="email" required />
		</div>
		<div>
			<label for="password" class="mb-1.5 block text-sm font-bold text-stone-700">Password <span class="font-normal text-stone-500">· at least 8 characters</span></label>
			<input id="password" type="password" name="password" class="field" minlength="8" autocomplete="new-password" required />
		</div>
		<div>
			<label for="passwordConfirm" class="mb-1.5 block text-sm font-bold text-stone-700">Repeat password</label>
			<input id="passwordConfirm" type="password" name="passwordConfirm" class="field" minlength="8" autocomplete="new-password" required />
		</div>
		<button type="submit" class="primary-button mt-1 w-full">Create account</button>
	</form>
	<p class="mt-5 text-center text-sm text-stone-500">
		Already have an account?
		<a href={resolve(`/login?next=${encodeURIComponent(data.next)}`)} class="font-bold text-emerald-700 hover:underline">Sign in</a>
	</p>
</div>
