import { createHash, timingSafeEqual } from 'node:crypto';
import { json } from '@sveltejs/kit';
import { sendNotification } from 'web-push';
import { env } from '$env/dynamic/private';
import { buildReminder, isPushEndpoint } from '$lib/server/push.js';

const digest = (text) => createHash('sha256').update(text).digest();

// Called hourly by the PocketBase cron job in pb_hooks/care.pb.js.
export async function POST({ request }) {
	const { PUSH_SECRET, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = env;
	if (!PUSH_SECRET || !VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) {
		return json({ error: 'Push reminders are not configured.' }, { status: 503 });
	}
	const authorization = request.headers.get('authorization') ?? '';
	if (!timingSafeEqual(digest(authorization), digest(`Bearer ${PUSH_SECRET}`))) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	const { subscriptions, households } = await request.json();
	const expired = [];
	let sent = 0;
	await Promise.all(
		subscriptions.map(async (subscription) => {
			// One bad subscription must not stop everyone else's reminder.
			try {
				if (!isPushEndpoint(subscription.endpoint)) return;
				const reminder = buildReminder(subscription, households);
				if (!reminder) return;
				await sendNotification(
					{ endpoint: subscription.endpoint, keys: subscription.keys },
					JSON.stringify(reminder),
					{
						TTL: 6 * 60 * 60,
						vapidDetails: {
							subject: VAPID_SUBJECT,
							publicKey: VAPID_PUBLIC_KEY,
							privateKey: VAPID_PRIVATE_KEY
						}
					}
				);
				sent++;
			} catch (error) {
				if (error?.statusCode === 404 || error?.statusCode === 410) expired.push(subscription.id);
				else console.error('Push reminder failed:', error?.statusCode ?? error?.message);
			}
		})
	);
	return json({ sent, expired });
}
