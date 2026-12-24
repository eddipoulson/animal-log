import { fail, redirect } from '@sveltejs/kit';
import { getHouseholdRecord, listHousehold, requireEditor } from '$lib/server/household.js';
import { parseAnimal } from '$lib/server/animals.js';
import { tankSize } from '$lib/server/tanks.js';

export async function load({ locals }) {
	requireEditor(locals);
	const habitats = await listHousehold(locals, 'habitats', { sort: 'name' });
	return {
		habitats: habitats.map((tank) => ({ id: tank.id, name: tank.name, ...tankSize(tank) }))
	};
}

export const actions = {
	add: async ({ locals, request }) => {
		requireEditor(locals);
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		if (!name) return fail(400, { error: 'Enter a name.' });
		const { values, error } = parseAnimal(formData);
		if (error) return fail(400, { error });
		if (values.habitat) await getHouseholdRecord(locals, 'habitats', values.habitat);

		const animal = await locals.pb.collection('animals').create({
			...values,
			name,
			owner: locals.pb.authStore.record.id,
			household: locals.household.id
		});

		throw redirect(303, formData.has('sticker') ? `/animals/${animal.id}?sticker` : '/animals');
	}
};
