<script>
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { clearAfterSave } from '$lib/forms.js';
	import { Check, Circle, ClipboardList, Plus, Repeat, Trash2 } from 'lucide-svelte';
	import { REPEAT_OPTIONS, repeatLabel } from '$lib/care.js';
	import { formatDateOnly, localDateKey } from '$lib/dates.js';

	let { data, form } = $props();
	let filter = $state('open');
	let repeatEvery = $state('0');
	let todayKey = $state('');

	let openTasks = $derived(data.tasks.filter((task) => !task.completed));
	let completedTasks = $derived(data.tasks.filter((task) => task.completed));
	let visibleTasks = $derived(
		filter === 'open'
			? openTasks
			: filter === 'mine'
				? openTasks.filter((task) => task.assignee === data.household.memberId)
				: filter === 'completed' ? completedTasks : data.tasks
	);

	function isOverdue(value) {
		return value && value.slice(0, 10) < todayKey;
	}

	onMount(() => {
		todayKey = localDateKey();
	});
</script>

<svelte:head>
	<title>Tasks · CritterCare</title>
	<meta name="description" content="Keep track of care tasks for your animals." />
</svelte:head>

<div class="flex flex-col gap-5">
	<header class="flex items-end justify-between gap-4">
		<div>
			<p class="text-sm font-bold text-emerald-700">Care routine</p>
			<h1 class="mt-1 font-lora text-3xl font-semibold tracking-tight sm:text-4xl">Tasks</h1>
			<p class="mt-1 text-sm text-stone-500">The little things that keep them thriving.</p>
		</div>
		<div class="hidden rounded-2xl bg-emerald-50 px-4 py-3 text-right sm:block">
			<p class="text-2xl font-bold text-emerald-800">{openTasks.length}</p>
			<p class="text-xs font-semibold text-emerald-700">to do</p>
		</div>
	</header>

	{#if data.household.canEdit}
	<section class="surface p-4 sm:p-5">
		<h2 class="mb-4 font-lora text-xl font-semibold">Add a task</h2>
		<form method="POST" action="?/add" use:enhance={clearAfterSave} class="grid gap-3 sm:grid-cols-2">
			<div class="sm:col-span-2">
				<label for="title" class="mb-1.5 block text-sm font-bold text-stone-700">What needs doing?</label>
				<input id="title" name="title" class="field" placeholder="e.g. Clean the terrarium" required maxlength="200" />
			</div>
			<div>
				<label for="subject" class="mb-1.5 block text-sm font-bold text-stone-700">Animal or tank <span class="font-normal text-stone-400">· optional</span></label>
				<select id="subject" name="subject" class="field">
					<option value="">General task</option>
					{#if data.habitats.length}
						<optgroup label="Tanks">
							{#each data.habitats as habitat (habitat.id)}<option value={`habitat:${habitat.id}`}>{habitat.name}</option>{/each}
						</optgroup>
					{/if}
					{#if data.animals.length}
						<optgroup label="Animals">
							{#each data.animals as animal (animal.id)}
								<option value={`animal:${animal.id}`}>{animal.habitatName ? `${animal.habitatName} · ` : ''}{animal.name}</option>
							{/each}
						</optgroup>
					{/if}
				</select>
			</div>
			<div>
				<label for="dueDate" class="mb-1.5 block text-sm font-bold text-stone-700">Due date <span class="font-normal text-stone-400">· optional</span></label>
				<input id="dueDate" name="dueDate" type="date" class="field" />
			</div>
			<div>
				<label for="repeatEvery" class="mb-1.5 block text-sm font-bold text-stone-700">Repeats</label>
				<select id="repeatEvery" name="repeatEvery" class="field" bind:value={repeatEvery}>
					<option value="0">Doesn't repeat</option>
					{#each REPEAT_OPTIONS as option (option.value)}<option value={String(option.value)}>{option.label}</option>{/each}
				</select>
			</div>
			<div>
				<label for="assignee" class="mb-1.5 block text-sm font-bold text-stone-700">Assigned to</label>
				<select id="assignee" name="assignee" class="field">
					<option value="">Anyone</option>
					{#each data.members as member (member.id)}<option value={member.id}>{member.name}</option>{/each}
				</select>
			</div>
			{#if repeatEvery !== '0' && data.members.length > 1}
				<label class="flex items-center gap-3 text-sm text-stone-700 sm:col-span-2">
					<input type="checkbox" name="rotate" class="h-4 w-4 accent-emerald-700" />
					Take turns: pass it to the next person each time it's done
				</label>
			{/if}
			<div class="sm:col-span-2">
				<label for="notes" class="mb-1.5 block text-sm font-bold text-stone-700">Notes <span class="font-normal text-stone-400">· optional</span></label>
				<textarea id="notes" name="notes" class="field min-h-20 resize-y" placeholder="Add any useful details"></textarea>
			</div>
			{#if form?.error}
				<p class="sm:col-span-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{form.error}</p>
			{/if}
			<button type="submit" class="primary-button sm:col-span-2"><Plus size={17} /> Add task</button>
		</form>
	</section>
	{/if}

	<section class="flex flex-col gap-3">
		<div class="flex items-center justify-between gap-3">
			<h2 class="text-xs font-bold uppercase tracking-[0.18em] text-stone-500">Your list</h2>
			<div class="flex rounded-xl bg-stone-100 p-1" aria-label="Filter tasks">
				{#each [{ id: 'open', label: 'To do' }, { id: 'mine', label: 'Mine' }, { id: 'all', label: 'All' }, { id: 'completed', label: 'Done' }] as option (option.id)}
					<button
						type="button"
						class="rounded-lg px-3 py-1.5 text-xs font-bold transition-colors {filter === option.id ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'}"
						aria-pressed={filter === option.id}
						onclick={() => (filter = option.id)}
					>{option.label}</button>
				{/each}
			</div>
		</div>

		{#if visibleTasks.length}
			<div class="grid gap-2">
				{#each visibleTasks as task (task.id)}
					<article class="surface flex items-start gap-3 p-4 transition-opacity {task.completed ? 'opacity-70' : ''}">
						<form method="POST" action="?/toggle" use:enhance class="pt-0.5">
							<input type="hidden" name="id" value={task.id} />
							<input type="hidden" name="completed" value={String(!task.completed)} />
							<button
								type="submit"
								class="flex h-7 w-7 items-center justify-center rounded-full transition-colors {task.completed ? 'bg-emerald-700 text-white' : 'border-2 border-stone-300 text-transparent hover:border-emerald-600'}"
								aria-label={task.completed ? `Mark ${task.title} as not done` : `Complete ${task.title}`}
								title={task.completed ? 'Mark as not done' : 'Mark complete'}
							>
								{#if task.completed}<Check size={15} />{:else}<Circle size={12} />{/if}
							</button>
						</form>
						<div class="min-w-0 flex-1">
							<h3 class="font-semibold text-stone-900 {task.completed ? 'text-stone-500 line-through' : ''}">{task.title}</h3>
							{#if task.notes}<p class="mt-1 whitespace-pre-line text-sm text-stone-500">{task.notes}</p>{/if}
							<div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium">
								{#if task.animalName || task.habitatName}<span class="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-800">{[task.habitatName, task.animalName].filter(Boolean).join(' · ')}</span>{/if}
								{#if task.assigneeName}<span class="rounded-full bg-sky-50 px-2.5 py-1 text-sky-800">{task.assigneeName}{task.rotate ? ' · taking turns' : ''}</span>{/if}
								{#if task.repeatEvery > 0}<span class="inline-flex items-center gap-1 text-stone-500"><Repeat size={12} /> {repeatLabel(task.repeatEvery)}</span>{/if}
								{#if task.completed && task.completedBy}<span class="text-stone-500">Done by {task.completedBy}</span>{/if}
								{#if task.dueDate}
									<span class="{!task.completed && isOverdue(task.dueDate) ? 'text-red-600' : 'text-stone-400'}">
										{!task.completed && isOverdue(task.dueDate) ? 'Overdue · ' : 'Due · '}{formatDateOnly(task.dueDate)}
									</span>
								{/if}
							</div>
						</div>
						{#if data.household.canEdit}
						<form method="POST" action="?/remove" use:enhance>
							<input type="hidden" name="id" value={task.id} />
							<button type="submit" class="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${task.title}`} title="Delete task">
								<Trash2 size={16} />
							</button>
						</form>
						{/if}
					</article>
				{/each}
			</div>
		{:else}
			<div class="surface flex flex-col items-center px-6 py-12 text-center">
				<div class="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
					<ClipboardList size={23} />
				</div>
				<h3 class="font-lora text-xl font-semibold">
					{filter === 'completed' ? 'Nothing completed yet' : filter === 'all' ? 'No tasks yet' : 'All caught up'}
				</h3>
				<p class="mt-1 max-w-xs text-sm text-stone-500">
					{filter === 'mine' ? 'Nothing is assigned to you right now.' : filter === 'open' && data.household.canEdit ? 'Add a care task above and it will show up here.' : 'Tasks you add will appear here.'}
				</p>
			</div>
		{/if}
	</section>
</div>
