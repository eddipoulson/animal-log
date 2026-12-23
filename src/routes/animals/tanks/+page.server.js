import { fail, redirect } from '@sveltejs/kit';
import { TANK_KINDS } from '$lib/care.js';
import { listHousehold, requireEditor } from '$lib/server/household.js';

export async function load({ locals }) {
	const [habitats, animals] = await Promise.all([
		listHousehold(locals, 'habitats', { sort: 'name' }),
		listHousehold(locals, 'animals', { fields: 'id,habitat' })
	]);

	const counts = {};
	for (const { habitat } of animals) if (habitat) counts[habitat] = (counts[habitat] ?? 0) + 1;

	return {
		habitats: habitats.map((habitat) => ({
			id: habitat.id,
			name: habitat.name,
			kind: habitat.kind,
			size: habitat.size,
			photo: habitat.photo,
			groupCount: counts[habitat.id] ?? 0
		}))
	};
}

export const actions = {
	add: async ({ locals, request }) => {
		requireEditor(locals);
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const kind = String(formData.get('kind') ?? '');
		const size = String(formData.get('size') ?? '').trim();
		if (!name || name.length > 100) {
			return fail(400, { error: 'Enter a tank name of 1–100 characters.' });
		}
		if (!Object.hasOwn(TANK_KINDS, kind)) return fail(400, { error: 'Choose a tank type.' });
		if (size.length > 100) return fail(400, { error: 'Keep the size under 100 characters.' });

		const habitat = await locals.pb.collection('habitats').create({
			name,
			kind,
			size,
			owner: locals.pb.authStore.record.id,
			household: locals.household.id
		});
		throw redirect(303, `/animals/tanks/${habitat.id}`);
	}
};
