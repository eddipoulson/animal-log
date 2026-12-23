import { error, fail, redirect } from '@sveltejs/kit';
import {
	callCareApi,
	getHouseholdRecord,
	listHousehold,
	requireEditor
} from '$lib/server/household.js';

export async function load({ locals }) {
	const { pb, household } = locals;
	const open = pb.filter('household = {:id} && completed = false', { id: household.id });
	const done = pb.filter('household = {:id} && completed = true', { id: household.id });
	const expand = 'animal,animal.habitat,habitat,assignee';
	const [openTasks, doneTasks, animals, habitats, members] = await Promise.all([
		pb.collection('tasks').getFullList({ filter: open, sort: 'dueDate,title', expand }),
		// Repeating tasks leave a completed copy behind each time, so only show recent ones.
		pb.collection('tasks').getList(1, 50, { filter: done, sort: '-completedAt', expand }),
		listHousehold(locals, 'animals', { sort: 'name', expand: 'habitat' }),
		listHousehold(locals, 'habitats', { sort: 'name' }),
		listHousehold(locals, 'memberships', { sort: 'created' })
	]);

	return {
		tasks: [...openTasks, ...doneTasks.items].map((task) => ({
			id: task.id,
			title: task.title,
			notes: task.notes,
			animalName: task.expand?.animal?.name ?? '',
			habitatName: task.expand?.habitat?.name ?? task.expand?.animal?.expand?.habitat?.name ?? '',
			assignee: task.assignee,
			assigneeName: task.expand?.assignee ? task.expand.assignee.name || 'Household member' : '',
			repeatEvery: task.repeatEvery,
			rotate: task.rotate,
			dueDate: task.dueDate,
			completed: task.completed,
			completedBy: task.completedBy,
			completedAt: task.completedAt
		})),
		animals: animals.map((animal) => ({
			id: animal.id,
			name: animal.name,
			habitatName: animal.expand?.habitat?.name ?? ''
		})),
		habitats: habitats.map(({ id, name }) => ({ id, name })),
		members: members.map(({ id, name }) => ({ id, name: name || 'Household member' }))
	};
}

export const actions = {
	add: async ({ locals, request }) => {
		requireEditor(locals);
		const formData = await request.formData();
		const title = String(formData.get('title') ?? '').trim();
		const notes = String(formData.get('notes') ?? '').trim();
		const [subject, subjectId] = String(formData.get('subject') ?? '').split(':');
		const assignee = String(formData.get('assignee') ?? '');
		const dueDateInput = String(formData.get('dueDate') ?? '');
		const repeatEvery = Number(formData.get('repeatEvery') || 0);

		if (!title) return fail(400, { error: 'Add a title for this task.' });
		if (title.length > 200) {
			return fail(400, { error: 'Task titles must be 200 characters or fewer.' });
		}
		if (!Number.isInteger(repeatEvery) || repeatEvery < 0 || repeatEvery > 3650) {
			return fail(400, { error: 'Choose how often this repeats.' });
		}
		if (subject === 'animal') await getHouseholdRecord(locals, 'animals', subjectId);
		if (subject === 'habitat') await getHouseholdRecord(locals, 'habitats', subjectId);
		if (assignee) await getHouseholdRecord(locals, 'memberships', assignee);

		let dueDate = '';
		if (dueDateInput) {
			const parsedDate = new Date(`${dueDateInput}T00:00:00.000Z`);
			if (
				!/^\d{4}-\d{2}-\d{2}$/.test(dueDateInput) ||
				Number.isNaN(parsedDate.getTime()) ||
				parsedDate.toISOString().slice(0, 10) !== dueDateInput
			) {
				return fail(400, { error: 'Choose a valid due date.' });
			}
			dueDate = parsedDate.toISOString();
		}

		await locals.pb.collection('tasks').create({
			title,
			notes,
			owner: locals.pb.authStore.record.id,
			household: locals.household.id,
			animal: subject === 'animal' ? subjectId : '',
			habitat: subject === 'habitat' ? subjectId : '',
			assignee,
			repeatEvery,
			rotate: repeatEvery > 0 && formData.get('rotate') === 'on',
			dueDate,
			completed: false
		});

		throw redirect(303, '/animals/tasks');
	},
	toggle: async ({ locals, request }) => {
		const formData = await request.formData();
		const result = await callCareApi(locals.pb, 'tasks/complete', {
			id: String(formData.get('id') ?? ''),
			completed: formData.get('completed') === 'true'
		});
		if (result.error) throw error(result.status, result.error);

		throw redirect(303, '/animals/tasks');
	},
	remove: async ({ locals, request }) => {
		requireEditor(locals);
		const formData = await request.formData();
		const task = await getHouseholdRecord(locals, 'tasks', formData.get('id'));
		await locals.pb.collection('tasks').delete(task.id);

		throw redirect(303, '/animals/tasks');
	}
};
