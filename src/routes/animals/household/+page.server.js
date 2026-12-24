import { fail, redirect } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';
import { callCareApi, HOUSEHOLD_COOKIE, listHousehold } from '$lib/server/household.js';

const isOwner = (locals) => locals.household.role === 'owner';

export async function load({ locals }) {
	const { pb, household } = locals;
	const [members, invites, subscriptions, animals, tanks] = await Promise.all([
		listHousehold(locals, 'memberships', { sort: 'created' }),
		isOwner(locals) ? listHousehold(locals, 'householdInvites', { sort: '-created' }) : [],
		pb.collection('pushSubscriptions').getFullList(),
		listHousehold(locals, 'animals', { sort: 'name' }),
		listHousehold(locals, 'habitats', { sort: 'name' })
	]);
	const now = Date.now();
	const me = members.find(({ id }) => id === household.memberId);

	return {
		members: members.map(({ id, name, role }) => ({
			id,
			role,
			name: name || 'Household member',
			isSelf: id === household.memberId
		})),
		invites: invites
			.filter((invite) => Date.parse(invite.expiresAt) > now)
			.map(({ id, role, expiresAt }) => ({ id, role, expiresAt })),
		push: {
			publicKey: env.VAPID_PUBLIC_KEY ?? '',
			subscriptions: subscriptions.map(({ endpoint, hour }) => ({ endpoint, hour }))
		},
		reminders: {
			animals: animals.map(({ id, name, habitat }) => ({ id, name, tankId: habitat })),
			tanks: tanks.map(({ id, name }) => ({ id, name })),
			muted: { animals: me?.mutedAnimals ?? [], tanks: me?.mutedHabitats ?? [] }
		}
	};
}

export const actions = {
	switch: async ({ locals, request, cookies }) => {
		const id = String((await request.formData()).get('household') ?? '');
		if (!locals.household.all.some((household) => household.id === id)) {
			return fail(400, { error: 'Choose one of your households.' });
		}
		cookies.set(HOUSEHOLD_COOKIE, id, { path: '/', maxAge: 60 * 60 * 24 * 365 });
		throw redirect(303, '/animals/household');
	},
	settings: async ({ locals, request }) => {
		if (!isOwner(locals)) return fail(403, { error: 'Only owners can change these settings.' });
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const tempUnit = formData.get('tempUnit') === 'C' ? 'C' : 'F';
		if (!name || name.length > 100) {
			return fail(400, { error: 'Enter a household name of 1–100 characters.' });
		}
		await locals.pb.collection('households').update(locals.household.id, { name, tempUnit });
		throw redirect(303, '/animals/household');
	},
	invite: async ({ locals, request, url }) => {
		const role = String((await request.formData()).get('role') ?? '');
		const result = await callCareApi(locals.pb, 'household/invite', {
			household: locals.household.id,
			role
		});
		if (result.error) return fail(result.status, { error: result.error });
		return { inviteUrl: new URL(`/join/${result.token}`, url.origin).toString() };
	},
	revokeInvite: async ({ locals, request }) => {
		if (!isOwner(locals)) return fail(403, { error: 'Only owners can cancel invites.' });
		const id = String((await request.formData()).get('id') ?? '');
		try {
			await locals.pb.collection('householdInvites').delete(id);
		} catch (error) {
			// Already used or cancelled, which is what was asked for.
			if (error?.status !== 404) throw error;
		}
		throw redirect(303, '/animals/household');
	},
	mutes: async ({ locals, request }) => {
		const formData = await request.formData();
		const result = await callCareApi(locals.pb, 'household/mutes', {
			household: locals.household.id,
			animals: formData.getAll('animals').map(String),
			habitats: formData.getAll('tanks').map(String)
		});
		if (result.error) return fail(result.status, { error: result.error });
		return { success: true };
	},
	member: async ({ locals, request }) => {
		const formData = await request.formData();
		const result = await callCareApi(locals.pb, 'household/member', {
			id: String(formData.get('id') ?? ''),
			action: String(formData.get('action') ?? ''),
			role: String(formData.get('role') ?? ''),
			name: String(formData.get('name') ?? '')
		});
		if (result.error) return fail(result.status, { error: result.error });
		throw redirect(303, '/animals/household');
	}
};
