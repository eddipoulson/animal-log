import { fail, redirect } from '@sveltejs/kit';
import { getHouseholdRecord, listHousehold } from '$lib/server/household.js';
import { logFeedings, parseFeeding } from '$lib/server/feedings.js';

export const actions = {
	add: async ({ locals, request }) => {
		const formData = await request.formData();
		const { values, error } = parseFeeding(formData);
		if (error) return fail(400, { error });
		const animal = await getHouseholdRecord(locals, 'animals', formData.get('animal'));

		let foodItem = '';
		let foodUsed = 0;
		if (formData.get('foodItem')) {
			const item = await getHouseholdRecord(locals, 'foodItems', formData.get('foodItem'));
			foodItem = item.id;
			foodUsed = Number(formData.get('foodUsed') || 0);
			if (!Number.isFinite(foodUsed) || foodUsed < 0) {
				return fail(400, { error: 'Enter how much stock you used, or 0.' });
			}
			values.food ||= item.name;
			values.amount ||= foodUsed ? `${foodUsed} ${item.unit}`.trim() : '';
		}
		if (!values.food) return fail(400, { error: 'Enter what you fed.' });

		const result = await logFeedings(locals.pb, {
			...values,
			animalIds: [animal.id],
			foodItem,
			foodUsed
		});
		if (result.duplicates.length) return fail(409, result);

		throw redirect(303, '/animals');
	}
};

export async function load({ locals, url }) {
	const [animals, foodItems] = await Promise.all([
		listHousehold(locals, 'animals', { sort: 'name', expand: 'habitat' }),
		listHousehold(locals, 'foodItems', { sort: 'name' })
	]);

	// Older links used names. Only honour those when the name is unambiguous.
	const name = url.searchParams.get('animal')?.toLowerCase();
	const named = name ? animals.filter((item) => item.name.toLowerCase() === name) : [];
	const requestedId = url.searchParams.get('animalId');
	const selectedId =
		animals.find((item) => item.id === requestedId)?.id ?? (named.length === 1 ? named[0].id : '');

	return {
		animals: animals.map((animal) => ({
			id: animal.id,
			name: animal.name,
			habitatName: animal.expand?.habitat?.name ?? ''
		})),
		foodItems: foodItems.map(({ id, name, unit, quantity }) => ({ id, name, unit, quantity })),
		selectedId,
		date: url.searchParams.get('date') || new Date()
	};
}
