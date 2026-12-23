import { redirect } from '@sveltejs/kit';

export async function load({ locals, url }) {
	if (!locals.pb.authStore.isValid) {
		const next = `${url.pathname}${url.search}`;
		throw redirect(303, `/login?next=${encodeURIComponent(next)}`);
	}
}
