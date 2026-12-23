import { json } from '@sveltejs/kit';
import { isPushEndpoint, localTime } from '$lib/server/push.js';

function isTimeZone(value) {
	try {
		localTime(Date.now(), value);
		return typeof value === 'string';
	} catch {
		return false;
	}
}

export async function POST({ locals, request }) {
	if (!locals.household) return json({ error: 'Sign in first.' }, { status: 401 });
	const { subscription, timeZone, hour } = await request.json();
	const { p256dh, auth } = subscription?.keys ?? {};
	if (
		!isPushEndpoint(subscription?.endpoint) ||
		typeof p256dh !== 'string' ||
		typeof auth !== 'string' ||
		!isTimeZone(timeZone) ||
		!Number.isInteger(hour) ||
		hour < 0 ||
		hour > 23
	) {
		return json({ error: 'This browser sent an unsupported subscription.' }, { status: 400 });
	}

	await locals.pb.collection('pushSubscriptions').create({
		user: locals.pb.authStore.record.id,
		endpoint: subscription.endpoint,
		keys: { p256dh, auth },
		timeZone,
		hour
	});
	return json({ success: true });
}

export async function DELETE({ locals, request }) {
	if (!locals.household) return json({ error: 'Sign in first.' }, { status: 401 });
	const { endpoint } = await request.json();
	const collection = locals.pb.collection('pushSubscriptions');
	const matches = await collection.getFullList({
		filter: locals.pb.filter('endpoint = {:endpoint}', { endpoint: String(endpoint ?? '') })
	});
	for (const { id } of matches) await collection.delete(id);
	return json({ success: true });
}
