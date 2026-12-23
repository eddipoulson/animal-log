/// <reference types="@sveltejs/kit" />
import { build, files, version } from '$service-worker';

// Create a unique cache name for this deployment
const CACHE = `cache-${version}`;

const ASSETS = [
	...build, // the app itself
	...files // everything in `static`
];

self.addEventListener('install', (event) => {
	// Take over straight away. Otherwise the previous version keeps running until every tab is
	// closed, and one from before push reminders would silently drop them.
	self.skipWaiting();
	event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
});

self.addEventListener('activate', (event) => {
	// Remove previous cached data from disk. Older versions also cached private pages.
	async function deleteOldCaches() {
		for (const key of await caches.keys()) {
			if (key !== CACHE) await caches.delete(key);
		}
	}

	event.waitUntil(deleteOldCaches());
});

self.addEventListener('fetch', (event) => {
	if (event.request.method !== 'GET') return;
	const url = new URL(event.request.url);
	if (url.origin !== self.location.origin) return;

	if (ASSETS.includes(url.pathname)) {
		event.respondWith(
			caches
				.open(CACHE)
				.then((cache) => cache.match(url.pathname))
				.then((cached) => cached ?? fetch(event.request))
		);
		return;
	}

	// Pages and their data are private to whoever is signed in, so they are never cached: on a
	// shared device the next person could otherwise read them offline.
	if (event.request.mode === 'navigate') {
		event.respondWith(
			fetch(event.request).catch(async () => {
				const cache = await caches.open(CACHE);
				return (await cache.match('/offline.html')) ?? Response.error();
			})
		);
	}
});

self.addEventListener('push', (event) => {
	const message = event.data?.json() ?? {};
	event.waitUntil(
		self.registration.showNotification(message.title ?? 'CritterCare', {
			body: message.body ?? '',
			icon: '/icons/icon_512.png',
			tag: 'care-reminder',
			// Replacing an undismissed reminder is silent unless asked otherwise.
			renotify: true,
			// Stay up until dismissed; desktop banners otherwise vanish within seconds.
			requireInteraction: true,
			data: { url: message.url ?? '/' }
		})
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	event.waitUntil(self.clients.openWindow(event.notification.data?.url ?? '/'));
});
