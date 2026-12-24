import { error } from '@sveltejs/kit';

export const HOUSEHOLD_COOKIE = 'household';

/** Loads the user's memberships and picks the household this device is showing. */
export async function loadHousehold(pb, preferredId) {
	const user = pb.authStore.record.id;
	const fetchMemberships = () =>
		pb.collection('memberships').getFullList({
			filter: pb.filter('user = {:user}', { user }),
			sort: 'created',
			expand: 'household'
		});

	let memberships = await fetchMemberships();
	if (!memberships.length) {
		await pb.send('/api/animal-log/household/ensure', { method: 'POST' });
		memberships = await fetchMemberships();
	}

	const active = memberships.find((item) => item.household === preferredId) ?? memberships[0];
	return {
		id: active.household,
		name: active.expand.household.name,
		tempUnit: active.expand.household.tempUnit || 'F',
		role: active.role,
		canEdit: active.role !== 'feeder',
		memberId: active.id,
		memberName: active.name,
		mutedAnimals: active.mutedAnimals ?? [],
		mutedTanks: active.mutedHabitats ?? [],
		all: memberships.map((item) => ({ id: item.household, name: item.expand.household.name }))
	};
}

/** PocketBase enforces this too; checking here gives a readable message instead of a 500. */
export function requireEditor(locals) {
	if (!locals.household.canEdit) {
		throw error(403, 'Your role in this household can log care but not change its setup.');
	}
}

/** Fetches a record from the active household, or responds with a 404. */
export async function getHouseholdRecord(locals, collection, id, options = {}) {
	try {
		return await locals.pb.collection(collection).getFirstListItem(
			locals.pb.filter('id = {:id} && household = {:household}', {
				id: String(id ?? ''),
				household: locals.household.id
			}),
			options
		);
	} catch (cause) {
		if (cause?.status === 404) throw error(404, 'Not found in this household.');
		throw cause;
	}
}

export function listHousehold(locals, collection, options = {}) {
	return locals.pb.collection(collection).getFullList({
		filter: locals.pb.filter('household = {:household}', { household: locals.household.id }),
		...options
	});
}

/** Calls one of our PocketBase endpoints, turning a refusal into `{ error }`. */
export async function callCareApi(pb, path, body) {
	try {
		return await pb.send(`/api/animal-log/${path}`, { method: 'POST', body });
	} catch (cause) {
		if (cause?.status >= 400 && cause.status < 500 && cause.response?.error) {
			return { error: cause.response.error, status: cause.status };
		}
		throw cause;
	}
}
