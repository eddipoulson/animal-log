import { fail, redirect } from '@sveltejs/kit';
import { TANK_KINDS } from '$lib/care.js';
import { listHousehold, requireEditor } from '$lib/server/household.js';
import { parseTankSize, tankSize } from '$lib/server/tanks.js';
import { describeTankSize, tankWarnings, usesMetric } from '$lib/species.js';

export async function load({ locals }) {
	const [habitats, animals] = await Promise.all([
		listHousehold(locals, 'habitats', { sort: 'name' }),
		listHousehold(locals, 'animals', {
			fields: 'id,habitat,description,quantity,juvenile'
		})
	]);

	const metric = usesMetric(locals.household.tempUnit);
	const inTank = (id) => animals.filter(({ habitat }) => habitat === id);

	return {
		habitats: habitats.map((habitat) => ({
			id: habitat.id,
			name: habitat.name,
			kind: habitat.kind,
			size: describeTankSize(habitat, metric),
			photo: habitat.photo,
			animalCount: inTank(habitat.id).reduce((sum, { quantity }) => sum + (quantity || 1), 0),
			tooSmallFor: tankWarnings(tankSize(habitat), inTank(habitat.id), metric).map(
				({ species }) => species
			)
		}))
	};
}

export const actions = {
	add: async ({ locals, request }) => {
		requireEditor(locals);
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const kind = String(formData.get('kind') ?? '');
		const { values: size, error } = parseTankSize(formData, locals.household.tempUnit);
		if (!name || name.length > 100) {
			return fail(400, { error: 'Enter a tank name of 1–100 characters.' });
		}
		if (!Object.hasOwn(TANK_KINDS, kind)) return fail(400, { error: 'Choose a tank type.' });
		if (error) return fail(400, { error });

		const habitat = await locals.pb.collection('habitats').create({
			name,
			kind,
			...size,
			owner: locals.pb.authStore.record.id,
			household: locals.household.id
		});
		throw redirect(303, `/animals/tanks/${habitat.id}`);
	}
};
