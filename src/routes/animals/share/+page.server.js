import { fail, redirect } from '@sveltejs/kit';
import {
	callCareApi,
	getHouseholdRecord,
	listHousehold,
	requireEditor
} from '$lib/server/household.js';

const hasEnded = (share) => share.revoked || Date.parse(share.expiresAt) <= Date.now();

export async function load({ locals }) {
	requireEditor(locals);
	const [animals, shares] = await Promise.all([
		listHousehold(locals, 'animals', { sort: 'name', expand: 'habitat' }),
		listHousehold(locals, 'careShares', { sort: '-created' })
	]);

	const animalNames = new Map(animals.map((animal) => [animal.id, animal.name]));
	const now = Date.now();
	return {
		animals: animals.map((animal) => ({
			id: animal.id,
			name: animal.name,
			description: animal.description,
			habitatName: animal.expand?.habitat?.name ?? ''
		})),
		shares: shares.map((share) => ({
			id: share.id,
			expiresAt: share.expiresAt,
			revoked: share.revoked,
			expired: Date.parse(share.expiresAt) <= now,
			permission: share.permission,
			groups: (share.sharedAnimals ?? []).map((id) => animalNames.get(id) ?? 'Removed animal')
		}))
	};
}

export const actions = {
	create: async ({ locals, request, url }) => {
		requireEditor(locals);
		const formData = await request.formData();
		const groupIds = [...new Set(formData.getAll('animals').map(String))];
		const permission = String(formData.get('permission') ?? '');
		if (!groupIds.length) return fail(400, { error: 'Select at least one animal.' });
		if (groupIds.length > 100 || groupIds.some((id) => !/^[a-z0-9]{15}$/.test(id))) {
			return fail(400, { error: 'Choose valid animals.' });
		}
		if (!['feeding_and_tasks', 'feeding_only', 'view_only'].includes(permission)) {
			return fail(400, { error: 'Choose a valid link permission.' });
		}

		const days = Number(formData.get('days'));
		if (!Number.isInteger(days) || days < 1 || days > 90) {
			return fail(400, { error: 'Choose a whole number of days from 1 to 90.' });
		}

		// PocketBase checks that every animal belongs to this household.
		const result = await callCareApi(locals.pb, 'vacation-share/create', {
			household: locals.household.id,
			groupIds,
			permission,
			days
		});
		if (result.error) return fail(result.status, { error: result.error });

		return {
			shareUrl: new URL(`/share/${result.token}`, url.origin).toString(),
			success: true
		};
	},
	revoke: async ({ locals, request }) => {
		requireEditor(locals);
		const formData = await request.formData();
		const share = await getHouseholdRecord(locals, 'careShares', formData.get('id'));
		await locals.pb.collection('careShares').update(share.id, { revoked: true });
		throw redirect(303, '/animals/share');
	},
	// Clears one expired or revoked link, or all of them when no id is given.
	remove: async ({ locals, request }) => {
		requireEditor(locals);
		const id = (await request.formData()).get('id');
		const shares = await listHousehold(locals, 'careShares');
		for (const share of shares) {
			if (!hasEnded(share) || (id && share.id !== id)) continue;
			try {
				await locals.pb.collection('careShares').delete(share.id);
			} catch (error) {
				// Someone else in the household just removed it.
				if (error?.status !== 404) throw error;
			}
		}
		throw redirect(303, '/animals/share');
	}
};
