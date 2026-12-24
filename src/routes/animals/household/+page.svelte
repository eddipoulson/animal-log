<script>
	import PageHeader from '$lib/PageHeader.svelte';
	import { enhance } from '$app/forms';
	import { Check, Copy, LogOut, Trash2, UserPlus } from 'lucide-svelte';
	import { ROLES } from '$lib/care.js';
	import { formatDateTime } from '$lib/dates.js';
	import { disablePush } from '$lib/push.js';
	import PushReminders from '$lib/PushReminders.svelte';
	import ReminderMutes from '$lib/ReminderMutes.svelte';

	let { data, form } = $props();
	let copied = $state(false);
	let isOwner = $derived(data.household.role === 'owner');
	let me = $derived(data.members.find((member) => member.isSelf));

	async function copyInvite() {
		await navigator.clipboard.writeText(form.inviteUrl);
		copied = true;
	}

	async function signOut(event) {
		event.preventDefault();
		const target = event.currentTarget;
		// Otherwise the next person to use this device would get this person's reminders.
		await disablePush().catch((error) => console.warn('Could not turn off reminders:', error));
		target.submit();
	}
</script>

<svelte:head>
	<title>Household · CritterCare</title>
</svelte:head>

<div class="mx-auto flex max-w-xl flex-col gap-5">
	<PageHeader title={data.household.name}>Everyone here shares the same animals, tanks, tasks and food stock.</PageHeader>
	{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}

	{#if data.household.all.length > 1}
		<form method="POST" action="?/switch" use:enhance class="card flex items-end gap-3">
			<div class="min-w-0 flex-1">
				<label for="household" class="mb-1.5 block text-sm font-bold text-stone-700">Showing on this device</label>
				<select id="household" name="household" class="field" value={data.household.id}>
					{#each data.household.all as household (household.id)}<option value={household.id}>{household.name}</option>{/each}
				</select>
			</div>
			<button class="secondary-button min-h-12.5">Switch</button>
		</form>
	{/if}

	<section class="card">
		<h2 class="section-title">People</h2>
		<div class="mt-2 divide-y divide-stone-100">
			{#each data.members as member (member.id)}
				<div class="flex items-center justify-between gap-3 py-3">
					<div class="min-w-0">
						<p class="truncate font-semibold text-stone-800">{member.name}{member.isSelf ? ' (you)' : ''}</p>
						<p class="text-sm text-stone-500">{ROLES[member.role].description}</p>
					</div>
					<div class="flex shrink-0 items-center gap-1">
						{#if isOwner}
							<form method="POST" action="?/member" use:enhance>
								<input type="hidden" name="id" value={member.id} />
								<input type="hidden" name="action" value="role" />
								<select name="role" aria-label={`Role for ${member.name}`} class="field" value={member.role} onchange={(event) => event.currentTarget.form.requestSubmit()}>
									{#each Object.entries(ROLES) as [value, role] (value)}<option {value}>{role.label}</option>{/each}
								</select>
							</form>
						{:else}
							<span class="text-sm font-semibold text-stone-600">{ROLES[member.role].label}</span>
						{/if}
						{#if (isOwner || member.isSelf) && data.members.length > 1}
							<form method="POST" action="?/member" use:enhance={({ cancel }) => {
								if (!confirm(member.isSelf ? `Leave ${data.household.name}?` : `Remove ${member.name} from this household?`)) cancel();
							}}>
								<input type="hidden" name="id" value={member.id} />
								<input type="hidden" name="action" value="remove" />
								<button class="icon-button" aria-label={member.isSelf ? 'Leave household' : `Remove ${member.name}`}>
									{#if member.isSelf}<LogOut size={16} />{:else}<Trash2 size={16} />{/if}
								</button>
							</form>
						{/if}
					</div>
				</div>
			{/each}
		</div>
		<form method="POST" action="?/member" use:enhance={() => ({ update }) => update({ reset: false })} class="mt-2 flex items-end gap-3 border-t border-stone-100 pt-4">
			<input type="hidden" name="id" value={data.household.memberId} />
			<input type="hidden" name="action" value="rename" />
			<div class="min-w-0 flex-1">
				<label for="memberName" class="mb-1.5 block text-sm font-bold text-stone-700">Your name on care logs</label>
				<input id="memberName" name="name" class="field" value={me?.name} required maxlength="100" />
			</div>
			<button class="secondary-button min-h-12.5">Save</button>
		</form>
	</section>

	{#if isOwner}
		<section class="card">
			<h2 class="section-title">Invite someone</h2>
			<p class="mt-1 text-sm text-stone-500">Each link adds one person and expires after 7 days. They need to sign in to use it.</p>
			<form method="POST" action="?/invite" use:enhance={() => {
				copied = false;
				return ({ update }) => update({ reset: false });
			}} class="mt-3 grid gap-3">
				<select name="role" class="field" aria-label="Role" value="member">
					{#each Object.entries(ROLES) as [value, role] (value)}<option {value}>{role.label}: {role.description.toLowerCase()}</option>{/each}
				</select>
				<button class="primary-button"><UserPlus size={17} /> Create invite link</button>
			</form>
			{#if form?.inviteUrl}
				<div class="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
					<p class="mb-2 text-sm font-bold text-emerald-900">Copy this now. It's only shown once.</p>
					<div class="flex gap-2">
						<input aria-label="Invite link" class="field min-w-0" readonly value={form.inviteUrl} />
						<button type="button" class="secondary-button" onclick={copyInvite} aria-label="Copy invite link">{#if copied}<Check size={17} />{:else}<Copy size={17} />{/if}</button>
					</div>
				</div>
			{/if}
			{#each data.invites as invite (invite.id)}
				<div class="mt-3 flex items-center justify-between gap-3 border-t border-stone-100 pt-3 text-sm text-stone-600">
					<span>{ROLES[invite.role].label} invite, expires {formatDateTime(invite.expiresAt)}</span>
					<form method="POST" action="?/revokeInvite" use:enhance>
						<input type="hidden" name="id" value={invite.id} />
						<button class="font-bold text-red-700 hover:underline">Cancel</button>
					</form>
				</div>
			{/each}
		</section>

		<section class="card">
			<h2 class="mb-3 section-title">Settings</h2>
			<form method="POST" action="?/settings" use:enhance={() => ({ update }) => update({ reset: false })} class="grid gap-3 sm:grid-cols-2">
				<div>
					<label for="householdName" class="mb-1.5 block text-sm font-bold text-stone-700">Household name</label>
					<input id="householdName" name="name" class="field" value={data.household.name} required maxlength="100" />
				</div>
				<div>
					<label for="tempUnit" class="mb-1.5 block text-sm font-bold text-stone-700">Temperatures in</label>
					<select id="tempUnit" name="tempUnit" class="field" value={data.household.tempUnit}>
						<option value="F">Fahrenheit</option>
						<option value="C">Celsius</option>
					</select>
				</div>
				<button class="secondary-button sm:col-span-2">Save settings</button>
			</form>
		</section>
	{/if}

	<PushReminders publicKey={data.push.publicKey} subscriptions={data.push.subscriptions} />
	{#if data.push.publicKey && (data.reminders.animals.length || data.reminders.tanks.length)}
		<!-- Keyed so switching households starts from that household's choices. -->
		{#key data.household.id}<ReminderMutes {...data.reminders} />{/key}
	{/if}

	<form method="POST" action="/login?/logout" onsubmit={signOut}>
		<button class="secondary-button w-full"><LogOut size={16} /> Sign out</button>
	</form>
</div>
