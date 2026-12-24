import { fail, redirect } from '@sveltejs/kit';
import { getHouseholdRecord, listHousehold } from '$lib/server/household.js';
import { logFeedings } from '$lib/server/feedings.js';

export async function load({ locals }) {
	const { mutedAnimals, mutedTanks } = locals.household;
	const [animals, subscriptions] = await Promise.all([
		listHousehold(locals, 'animals', { sort: 'name', expand: 'habitat' }),
		// PocketBase only returns the user's own.
		locals.pb.collection('pushSubscriptions').getList(1, 1)
	]);

	return {
		hasReminders: subscriptions.items.length > 0,
		animals: animals.map((animal) => ({
			id: animal.id,
			name: animal.name,
			description: animal.description,
			quantity: animal.quantity || 1,
			dates: animal.dates ?? [],
			feedEvery: animal.feedEvery,
			lastFed: animal.lastFed,
			lastFood: animal.lastFood,
			muted: mutedAnimals.includes(animal.id) || mutedTanks.includes(animal.habitat),
			habitatId: animal.habitat ?? '',
			habitatName: animal.expand?.habitat?.name ?? ''
		}))
	};
}

export const actions = {
	repeatLast: async ({ locals, request }) => {
		const formData = await request.formData();
		const animal = await getHouseholdRecord(locals, 'animals', formData.get('animal'));

		let previous;
		try {
			previous = await locals.pb
				.collection('feedings')
				.getFirstListItem(
					locals.pb.filter('animal = {:animal} && refused = false', { animal: animal.id }),
					{ sort: '-fed' }
				);
		} catch (error) {
			if (error?.status === 404) {
				return fail(400, { error: 'Log a feeding before repeating one.' });
			}
			throw error;
		}

		const result = await logFeedings(locals.pb, {
			animalIds: [animal.id],
			confirm: String(formData.get('confirm') ?? ''),
			food: previous.food,
			amount: previous.amount,
			foodItem: previous.foodItem,
			foodUsed: previous.foodUsed,
			refused: false,
			fed: new Date().toISOString()
		});
		if (result.duplicates.length) return fail(409, result);

		throw redirect(303, '/animals');
	}
};
