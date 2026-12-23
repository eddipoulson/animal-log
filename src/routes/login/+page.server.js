import { redirect } from '@sveltejs/kit';
import { REDIRECT_URL } from '$env/static/private';
import { pb } from '$lib/pocketbase.js';
import { getSafeReturnPath } from '$lib/server/return-path.js';

export const load = async ({ locals, url }) => {
	const next = getSafeReturnPath(url.searchParams.get('next'), url.origin);
	if (locals.pb.authStore.model) {
		return redirect(303, next);
	}

	const authMethods = await pb.collection('users').listAuthMethods();
	const fail = url.searchParams.get('fail') === 'true';

	return { providers: authMethods.oauth2.providers, fail, next };
};

export const actions = {
	login: async ({ locals, request, url }) => {
		const formData = await request.formData();
		const data = Object.fromEntries([...formData]);
		const next = getSafeReturnPath(formData.get('next'), url.origin);

		try {
			await locals.pb.collection('users').authWithPassword(data.email, data.password);
		} catch {
			console.warn('Password authentication failed');
			throw redirect(303, `/login?fail=true&next=${encodeURIComponent(next)}`);
		}

		throw redirect(303, next);
	},
	google: async ({ locals, cookies, request, url }) => {
		const formData = await request.formData();
		const next = getSafeReturnPath(formData.get('next'), url.origin);
		const provider = (await locals.pb.collection('users').listAuthMethods()).oauth2.providers.find(
			(p) => p.name === 'google'
		);
		cookies.set('provider', JSON.stringify({ ...provider, next }), {
			httpOnly: true,
			path: '/auth/callback/google'
		});

		throw redirect(303, provider.authUrl + REDIRECT_URL + provider.name);
	},
	logout: async ({ locals }) => {
		await locals.pb.authStore.clear();
		throw redirect(303, '/login');
	}
};
