import { redirect } from '@sveltejs/kit';
import { listHousehold } from '$lib/server/household.js';

export async function load({ locals }) {
	if (!locals.pb.authStore.isValid) {
		throw redirect(303, '/login');
	}

	const { pb, household } = locals;
	const [animals, foodItems, feedings, tasks] = await Promise.all([
		listHousehold(locals, 'animals', { sort: 'name', expand: 'habitat' }),
		listHousehold(locals, 'foodItems', { sort: 'name' }),
		pb.collection('feedings').getList(1, 6, {
			filter: pb.filter('animal.household = {:id}', { id: household.id }),
			sort: '-fed',
			expand: 'animal,animal.habitat'
		}),
		pb.collection('tasks').getFullList({
			filter: pb.filter('household = {:id} && completed = false', { id: household.id }),
			sort: 'dueDate,title',
			expand: 'animal,animal.habitat,habitat,assignee'
		})
	]);

	return {
		animals: animals.map((animal) => ({
			id: animal.id,
			name: animal.name,
			description: animal.description,
			quantity: animal.quantity || 1,
			dates: animal.dates ?? [],
			feedEvery: animal.feedEvery,
			lastFed: animal.lastFed,
			habitatId: animal.habitat,
			habitatName: animal.expand?.habitat?.name ?? ''
		})),
		lowStock: foodItems
			.filter((item) => item.quantity <= item.lowAt)
			.map(({ id, name, unit, quantity }) => ({ id, name, unit, quantity })),
		feedings: feedings.items.map((feeding) => ({
			id: feeding.id,
			food: feeding.food,
			fed: feeding.fed,
			fedBy: feeding.fedBy,
			amount: feeding.amount,
			refused: feeding.refused,
			animalName: feeding.expand?.animal?.name ?? 'Animal group',
			habitatName: feeding.expand?.animal?.expand?.habitat?.name ?? ''
		})),
		tasks: tasks.map((task) => ({
			id: task.id,
			title: task.title,
			dueDate: task.dueDate,
			animalName: task.expand?.animal?.name ?? '',
			assigneeName: task.expand?.assignee?.name ?? '',
			habitatName: task.expand?.habitat?.name ?? task.expand?.animal?.expand?.habitat?.name ?? ''
		}))
	};
}
