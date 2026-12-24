import { feedingStatus } from '$lib/care.js';

const PUSH_HOSTS = [
	'fcm.googleapis.com',
	'.push.services.mozilla.com',
	'.push.apple.com',
	'.notify.windows.com'
];

/** Subscriptions come from browsers, so only ever send to real push services. */
export function isPushEndpoint(endpoint) {
	let url;
	try {
		url = new URL(endpoint);
	} catch {
		return false;
	}
	return (
		url.protocol === 'https:' &&
		!url.port &&
		PUSH_HOSTS.some((host) =>
			host.startsWith('.') ? url.hostname.endsWith(host) : url.hostname === host
		)
	);
}

/** The local day (YYYY-MM-DD) and hour in a time zone. Throws if the zone is unknown. */
export function localTime(value, timeZone) {
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat('en-CA', {
			timeZone,
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			hourCycle: 'h23'
		})
			.formatToParts(new Date(value))
			.map(({ type, value }) => [type, value])
	);
	return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

const list = (names) =>
	names.length > 3
		? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more`
		: names.join(', ');

/** Builds the reminder for one subscription, or null when nothing is due or it isn't time yet. */
export function buildReminder(subscription, households, now = new Date()) {
	const { day, hour } = localTime(now, subscription.timeZone);
	if (hour !== subscription.hour) return null;

	const feedings = [];
	const tasks = [];
	for (const membership of subscription.memberships) {
		const household = households[membership.household];
		const { mutedAnimals = [], mutedHabitats = [] } = membership;
		const muted = new Set([
			...mutedAnimals,
			...mutedHabitats,
			// Muting a tank mutes the animals in it.
			...household.animals
				.filter((item) => mutedHabitats.includes(item.habitat))
				.map(({ id }) => id)
		]);
		for (const animal of household.animals) {
			if (muted.has(animal.id)) continue;
			const lastFed = animal.lastFed ? localTime(animal.lastFed, subscription.timeZone).day : '';
			if (feedingStatus(animal, lastFed, day).due) feedings.push(animal.name);
		}
		for (const task of household.tasks) {
			// Being assigned a task outweighs having muted what it's for.
			const isMine = task.assignee
				? task.assignee === membership.id
				: !muted.has(task.animal) && !muted.has(task.habitat);
			if (isMine && task.dueDate.slice(0, 10) <= day) tasks.push(task.title);
		}
	}
	if (!feedings.length && !tasks.length) return null;

	const lines = [];
	if (feedings.length) lines.push(`Feed: ${list(feedings)}`);
	if (tasks.length) lines.push(`Tasks: ${list(tasks)}`);
	return { title: "Today's critter care", body: lines.join('\n'), url: '/' };
}
