import { redirect } from '@sveltejs/kit';
import PocketBase from 'pocketbase';
import { PUBLIC_POCKETBASE_URL } from '$env/static/public';
import { HOUSEHOLD_COOKIE, loadHousehold } from '$lib/server/household.js';

export const handle = async ({ event, resolve }) => {
	event.locals.pb = new PocketBase(PUBLIC_POCKETBASE_URL);
	// The SDK otherwise cancels parallel requests to the same collection. This client only
	// lives for one request, so there is nothing stale to cancel.
	event.locals.pb.autoCancellation(false);
	event.locals.pb.authStore.loadFromCookie(event.request.headers.get('cookie') || '');

	try {
		event.locals.pb.authStore.isValid && (await event.locals.pb.collection('users').authRefresh());
	} catch {
		event.locals.pb.authStore.clear();
	}

	const { pathname, search } = event.url;
	if (event.locals.pb.authStore.isValid) {
		event.locals.household = await loadHousehold(
			event.locals.pb,
			event.cookies.get(HOUSEHOLD_COOKIE)
		);
	} else if (pathname === '/animals' || pathname.startsWith('/animals/')) {
		// Guarded here as well as in the layout, because form actions don't run layout loads.
		throw redirect(303, `/login?next=${encodeURIComponent(pathname + search)}`);
	}

	const response = await resolve(event);

	response.headers.append(
		'set-cookie',
		event.locals.pb.authStore.exportToCookie({ sameSite: 'Lax' })
	);

	return response;
};
