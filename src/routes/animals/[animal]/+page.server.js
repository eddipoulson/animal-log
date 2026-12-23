import { fail, redirect } from '@sveltejs/kit';
import { CARE_LOG_KINDS } from '$lib/care.js';
import { getHouseholdRecord, requireEditor } from '$lib/server/household.js';

export async function load({ params, locals }) {
	const { pb } = locals;
	const animal = await getHouseholdRecord(locals, 'animals', params.animal, { expand: 'habitat' });
	const filter = pb.filter('animal = {:animal}', { animal: animal.id });
	const [feedings, careLogs] = await Promise.all([
		pb.collection('feedings').getList(1, 100, { filter, sort: '-fed' }),
		pb.collection('careLogs').getFullList({ filter, sort: '-happenedAt' })
	]);

	return {
		id: animal.id,
		name: animal.name,
		description: animal.description,
		quantity: animal.quantity || 1,
		habitatId: animal.habitat,
		habitatName: animal.expand?.habitat?.name ?? '',
		feedingCount: feedings.totalItems,
		feedings: feedings.items.map(({ id, food, amount, refused, fed, fedBy }) => ({
			id,
			food,
			amount,
			refused,
			fed,
			fedBy
		})),
		careLogs: careLogs.map(({ id, kind, grams, notes, happenedAt, loggedBy }) => ({
			id,
			kind,
			grams,
			notes,
			happenedAt,
			loggedBy
		}))
	};
}

async function removeEntry({ locals, params, request }, collection) {
	requireEditor(locals);
	const animal = await getHouseholdRecord(locals, 'animals', params.animal);
	const id = String((await request.formData()).get('id') ?? '');
	try {
		const entry = await locals.pb
			.collection(collection)
			.getFirstListItem(
				locals.pb.filter('id = {:id} && animal = {:animal}', { id, animal: animal.id })
			);
		await locals.pb.collection(collection).delete(entry.id);
	} catch (error) {
		if (error?.status === 404) return fail(404, { error: 'That entry was already removed.' });
		throw error;
	}
	throw redirect(303, `/animals/${animal.id}`);
}

export const actions = {
	removeFeeding: (event) => removeEntry(event, 'feedings'),
	removeLog: (event) => removeEntry(event, 'careLogs'),
	addLog: async ({ locals, params, request }) => {
		requireEditor(locals);
		const animal = await getHouseholdRecord(locals, 'animals', params.animal);
		const formData = await request.formData();
		const kind = String(formData.get('kind') ?? '');
		const notes = String(formData.get('notes') ?? '').trim();
		const grams = kind === 'weight' ? Number(formData.get('grams')) : 0;
		const happenedAt = new Date(String(formData.get('happenedAt') ?? ''));

		if (!Object.hasOwn(CARE_LOG_KINDS, kind)) return fail(400, { error: 'Choose what to log.' });
		if (kind === 'weight' && !(grams > 0 && Number.isFinite(grams))) {
			return fail(400, { error: 'Enter a weight in grams.' });
		}
		if (['note', 'medication'].includes(kind) && !notes) {
			return fail(400, { error: 'Add a few details.' });
		}
		if (notes.length > 2000) return fail(400, { error: 'Keep notes under 2,000 characters.' });
		if (Number.isNaN(happenedAt.getTime())) return fail(400, { error: 'Choose a valid date.' });

		await locals.pb.collection('careLogs').create({
			animal: animal.id,
			kind,
			grams,
			notes,
			happenedAt: happenedAt.toISOString()
		});
		throw redirect(303, `/animals/${animal.id}`);
	},
	deleteAnimal: async ({ locals, params }) => {
		requireEditor(locals);
		const animal = await getHouseholdRecord(locals, 'animals', params.animal);
		await locals.pb.collection('animals').delete(animal.id);
		throw redirect(303, '/animals');
	}
};
