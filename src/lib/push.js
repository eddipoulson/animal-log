/** Turns off reminders on this device. Safe to call when they were never on. */
export async function disablePush() {
	const registration = await navigator.serviceWorker?.getRegistration();
	const subscription = await registration?.pushManager?.getSubscription();
	if (!subscription) return;
	await fetch('/api/push/subscribe', {
		method: 'DELETE',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ endpoint: subscription.endpoint })
	});
	await subscription.unsubscribe();
}

export async function enablePush(publicKey, hour) {
	if ((await Notification.requestPermission()) !== 'granted') {
		throw new Error('Notifications are blocked for this site in your browser settings.');
	}
	// Start fresh: this device's old subscription could belong to someone else.
	await disablePush();
	const registration = await navigator.serviceWorker.ready;
	const subscription = await registration.pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: publicKey
	});
	const response = await fetch('/api/push/subscribe', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			subscription,
			hour,
			timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone
		})
	});
	if (!response.ok) {
		await subscription.unsubscribe();
		throw new Error('Could not turn on reminders. Try again in a moment.');
	}
}
