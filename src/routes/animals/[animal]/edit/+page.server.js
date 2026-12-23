import { fail, redirect } from '@sveltejs/kit';
import { getHouseholdRecord, listHousehold, requireEditor } from '$lib/server/household.js';
import { parseAnimal } from '$lib/server/animals.js';
import { tankSize } from '$lib/server/tanks.js';

export async function load({ locals, params }) {
	requireEditor(locals);
	const [animal, habitats] = await Promise.all([
		getHouseholdRecord(locals, 'animals', params.animal),
		listHousehold(locals, 'habitats', { sort: 'name' })
	]);

	return {
		animal: {
			id: animal.id,
			name: animal.name,
			description: animal.description,
			dates: animal.dates ?? [],
			feedEvery: animal.feedEvery,
			quantity: animal.quantity || 1,
			habitat: animal.habitat ?? '',
			juvenile: animal.juvenile
		},
		habitats: habitats.map((tank) => ({ id: tank.id, name: tank.name, ...tankSize(tank) }))
	};
}

export const actions = {
	edit: async ({ locals, request, params }) => {
		requireEditor(locals);
		const { values, error } = parseAnimal(await request.formData());
		if (error) return fail(400, { error });
		const animal = await getHouseholdRecord(locals, 'animals', params.animal);
		if (values.habitat) await getHouseholdRecord(locals, 'habitats', values.habitat);

		await locals.pb.collection('animals').update(animal.id, values);

		throw redirect(303, '/animals');
	}
};
