<script>
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { BellRing } from 'lucide-svelte';
	import { disablePush, enablePush } from '$lib/push.js';

	let { publicKey, subscriptions } = $props();
	let supported = $state(true);
	let endpoint = $state('');
	let hour = $state(9);
	let busy = $state(false);
	let message = $state('');
	let active = $derived(subscriptions.find((item) => item.endpoint === endpoint));

	async function refresh() {
		const registration = await navigator.serviceWorker.getRegistration();
		const subscription = await registration?.pushManager.getSubscription();
		endpoint = subscription?.endpoint ?? '';
	}

	onMount(async () => {
		supported = 'serviceWorker' in navigator && 'PushManager' in window;
		if (!supported) return;
		await refresh();
		if (active) hour = active.hour;
	});

	async function run(action) {
		busy = true;
		message = '';
		try {
			await action();
			await invalidateAll();
			await refresh();
		} catch (error) {
			message = error.message;
		} finally {
			busy = false;
		}
	}

	const hourLabel = (value) =>
		new Date(2000, 0, 1, value).toLocaleTimeString(undefined, { hour: 'numeric' });
</script>

<section class="surface p-4 sm:p-5">
	<h2 class="flex items-center gap-2 font-lora text-xl font-semibold"><BellRing size={19} class="text-emerald-700" /> Daily reminder</h2>
	<p class="mt-1 text-sm text-stone-500">One notification a day on this device, only when a feeding or task is due.</p>
	{#if !publicKey}
		<p class="mt-3 text-sm text-stone-600">Reminders haven't been set up on this server yet. The README explains how.</p>
	{:else if !supported}
		<p class="mt-3 text-sm text-stone-600">This browser can't receive notifications. On iPhone, add CritterCare to your Home Screen and open it from there.</p>
	{:else}
		<div class="mt-3 flex flex-wrap items-end gap-3">
			<div>
				<label for="hour" class="mb-1.5 block text-sm font-bold text-stone-700">Remind me at</label>
				<select id="hour" class="field" bind:value={hour}>
					{#each Array.from({ length: 24 }, (_, i) => i) as value (value)}<option {value}>{hourLabel(value)}</option>{/each}
				</select>
			</div>
			<button class="primary-button" disabled={busy || active?.hour === hour} onclick={() => run(() => enablePush(publicKey, hour))}>
				{active ? 'Change time' : 'Turn on'}
			</button>
			{#if active}<button class="secondary-button" disabled={busy} onclick={() => run(disablePush)}>Turn off</button>{/if}
		</div>
		{#if message}<p class="mt-2 text-sm text-red-700" role="alert">{message}</p>{/if}
	{/if}
</section>
