import { DAYS_OF_WEEK } from '$lib/dates.js';

export const TANK_KINDS = {
	freshwater: 'Freshwater aquarium',
	saltwater: 'Saltwater aquarium',
	terrarium: 'Terrarium',
	paludarium: 'Paludarium',
	other: 'Other habitat'
};

// Temperatures are stored in °C and shown in the household's unit.
export const METRICS = {
	temperature: { label: 'Temperature', unit: '°C', min: -20, max: 100 },
	humidity: { label: 'Humidity', unit: '%', min: 0, max: 100 },
	ph: { label: 'pH', unit: '', min: 0, max: 14 },
	ammonia: { label: 'Ammonia', unit: 'ppm', min: 0, max: 1000 },
	nitrite: { label: 'Nitrite', unit: 'ppm', min: 0, max: 1000 },
	nitrate: { label: 'Nitrate', unit: 'ppm', min: 0, max: 1000 },
	salinity: { label: 'Salinity', unit: 'ppt', min: 0, max: 100 }
};

const KIND_METRICS = {
	freshwater: ['temperature', 'ph', 'ammonia', 'nitrite', 'nitrate'],
	saltwater: ['temperature', 'salinity', 'ph', 'ammonia', 'nitrite', 'nitrate'],
	terrarium: ['temperature', 'humidity'],
	paludarium: ['temperature', 'humidity', 'ph', 'ammonia', 'nitrite', 'nitrate'],
	other: ['temperature', 'humidity']
};

const WET_MAINTENANCE = [
	{ title: 'Water change', every: 7 },
	{ title: 'Clean filter', every: 30 }
];
const DRY_MAINTENANCE = [
	{ title: 'Spot clean', every: 7 },
	{ title: 'Replace substrate', every: 90 },
	{ title: 'Replace UVB bulb', every: 180 }
];

export function metricsFor(kind) {
	return KIND_METRICS[kind] ?? KIND_METRICS.other;
}

export function maintenanceFor(kind) {
	if (kind === 'freshwater' || kind === 'saltwater') return WET_MAINTENANCE;
	if (kind === 'paludarium') return [...WET_MAINTENANCE, ...DRY_MAINTENANCE];
	return DRY_MAINTENANCE;
}

const round = (value, places = 2) => Number(value.toFixed(places));

export function toDisplay(metric, value, tempUnit) {
	if (metric !== 'temperature') return round(value);
	return round(tempUnit === 'C' ? value : (value * 9) / 5 + 32, 1);
}

export function fromDisplay(metric, value, tempUnit) {
	return metric === 'temperature' && tempUnit !== 'C' ? ((value - 32) * 5) / 9 : value;
}

export function metricUnit(metric, tempUnit) {
	return metric === 'temperature' ? `°${tempUnit === 'C' ? 'C' : 'F'}` : METRICS[metric].unit;
}

// The small tolerance absorbs °F to °C rounding, so 80 °F is inside a 75–80 °F range.
export function rangeStatus(value, target) {
	if (target?.min != null && value < target.min - 0.001) return 'low';
	if (target?.max != null && value > target.max + 0.001) return 'high';
	return 'ok';
}

export const REPEAT_OPTIONS = [
	{ value: 1, label: 'Every day' },
	{ value: 2, label: 'Every 2 days' },
	{ value: 3, label: 'Every 3 days' },
	{ value: 7, label: 'Every week' },
	{ value: 14, label: 'Every 2 weeks' },
	{ value: 30, label: 'Every 30 days' },
	{ value: 90, label: 'Every 90 days' },
	{ value: 180, label: 'Every 180 days' },
	{ value: 365, label: 'Every year' }
];

export function repeatLabel(days) {
	return REPEAT_OPTIONS.find((option) => option.value === days)?.label ?? `Every ${days} days`;
}

export function addDays(dayKey, days) {
	const date = new Date(`${dayKey}T00:00:00.000Z`);
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

/**
 * Works out where an animal is in its feeding schedule. Both days are YYYY-MM-DD in the
 * viewer's time zone; `lastFedKey` is empty if it has never been fed.
 */
export function feedingStatus(animal, lastFedKey, todayKey) {
	if (!todayKey) return { scheduled: false, due: false };
	const fedToday = lastFedKey === todayKey;
	if (animal.feedEvery > 0) {
		const due = !lastFedKey || addDays(lastFedKey, animal.feedEvery) <= todayKey;
		return { scheduled: due || fedToday, due };
	}
	const weekday = DAYS_OF_WEEK[new Date(`${todayKey}T00:00:00.000Z`).getUTCDay()];
	const scheduled = (animal.dates ?? []).includes(weekday);
	return { scheduled, due: scheduled && !fedToday };
}

export const CARE_LOG_KINDS = {
	weight: 'Weight',
	shed: 'Shed',
	medication: 'Medication',
	vet: 'Vet visit',
	note: 'Note'
};

export const ROLES = {
	owner: { label: 'Owner', description: 'Everything, including managing people' },
	member: { label: 'Member', description: 'Everything except managing people' },
	feeder: { label: 'Feeder', description: 'Log feedings and readings, complete tasks' }
};
