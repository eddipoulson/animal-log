import { fail, redirect } from '@sveltejs/kit';
import { callCareApi, HOUSEHOLD_COOKIE } from '$lib/server/household.js';

export async function load({ locals, params, url }) {
	if (!locals.pb.authStore.isValid) {
		throw redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
	}
	const invite = await callCareApi(locals.pb, 'household/join', { token: params.token });
	return { invite, suggestedName: locals.pb.authStore.record.name ?? '' };
}

export const actions = {
	default: async ({ locals, params, request, cookies, url }) => {
		if (!locals.pb.authStore.isValid) {
			throw redirect(303, `/login?next=${encodeURIComponent(url.pathname)}`);
		}
		const result = await callCareApi(locals.pb, 'household/join', {
			token: params.token,
			accept: true,
			name: String((await request.formData()).get('name') ?? '')
		});
		if (result.error) return fail(result.status, { error: result.error });

		cookies.set(HOUSEHOLD_COOKIE, result.household, { path: '/', maxAge: 60 * 60 * 24 * 365 });
		throw redirect(303, '/');
	}
};
