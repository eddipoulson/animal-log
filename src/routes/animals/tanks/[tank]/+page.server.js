import { fail, redirect } from '@sveltejs/kit';
import {
	addDays,
	fromDisplay,
	maintenanceFor,
	METRICS,
	metricsFor,
	TANK_KINDS,
	toDisplay
} from '$lib/care.js';
import { getHouseholdRecord, requireEditor } from '$lib/server/household.js';
import { logFeedings, parseFeeding } from '$lib/server/feedings.js';
import { parseTankSize, tankSize } from '$lib/server/tanks.js';

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export async function load({ locals, params }) {
	const { pb, household } = locals;
	const tank = await getHouseholdRecord(locals, 'habitats', params.tank);
	const filter = pb.filter('habitat = {:tank}', { tank: tank.id });
	const [animals, tasks, readings] = await Promise.all([
		pb.collection('animals').getFullList({ filter, sort: 'name' }),
		pb
			.collection('tasks')
			.getFullList({ filter: `${filter} && completed = false`, sort: 'dueDate' }),
		pb.collection('readings').getList(1, 500, { filter, sort: '-takenAt' })
	]);

	const unit = household.tempUnit;
	const targets = {};
	for (const [metric, range] of Object.entries(tank.targets ?? {})) {
		if (!Object.hasOwn(METRICS, metric)) continue;
		targets[metric] = {
			min: range.min == null ? null : toDisplay(metric, range.min, unit),
			max: range.max == null ? null : toDisplay(metric, range.max, unit)
		};
	}

	return {
		tank: {
			id: tank.id,
			name: tank.name,
			...tankSize(tank),
			notes: tank.notes,
			photo: tank.photo,
			targets
		},
		animals: animals.map(({ id, name, description, quantity, juvenile, lastFed, lastFood }) => ({
			id,
			name,
			description,
			quantity: quantity || 1,
			juvenile,
			lastFed,
			lastFood
		})),
		tasks: tasks.map(({ id, title, dueDate, repeatEvery }) => ({
			id,
			title,
			dueDate,
			repeatEvery
		})),
		readings: readings.items.map(({ id, metric, value, takenAt, loggedBy }) => ({
			id,
			metric,
			value: toDisplay(metric, value, unit),
			takenAt,
			loggedBy
		}))
	};
}

/** Reads an optional number field in the household's units. Returns undefined if invalid. */
function readMetric(formData, field, metric, tempUnit) {
	const text = String(formData.get(field) ?? '').trim();
	if (!text) return null;
	const value = fromDisplay(metric, Number(text), tempUnit);
	const { min, max } = METRICS[metric];
	return Number.isFinite(value) && value >= min && value <= max ? value : undefined;
}

export const actions = {
	addReadings: async ({ locals, params, request }) => {
		const tank = await getHouseholdRecord(locals, 'habitats', params.tank);
		const formData = await request.formData();
		const readings = [];
		for (const metric of metricsFor(tank.kind)) {
			const value = readMetric(formData, metric, metric, locals.household.tempUnit);
			if (value === undefined) {
				return fail(400, { readingError: `Check the ${METRICS[metric].label} value.` });
			}
			if (value !== null) readings.push({ metric, value });
		}
		if (!readings.length) return fail(400, { readingError: 'Enter at least one reading.' });

		const takenAt = new Date().toISOString();
		await Promise.all(
			readings.map((reading) =>
				locals.pb.collection('readings').create({ ...reading, habitat: tank.id, takenAt })
			)
		);
		throw redirect(303, `/animals/tanks/${tank.id}`);
	},
	removeReading: async ({ locals, params, request }) => {
		requireEditor(locals);
		const tank = await getHouseholdRecord(locals, 'habitats', params.tank);
		const id = String((await request.formData()).get('id') ?? '');
		try {
			const reading = await locals.pb
				.collection('readings')
				.getFirstListItem(
					locals.pb.filter('id = {:id} && habitat = {:tank}', { id, tank: tank.id })
				);
			await locals.pb.collection('readings').delete(reading.id);
		} catch (error) {
			if (error?.status === 404) return fail(404, { readingError: 'Reading already removed.' });
			throw error;
		}
		throw redirect(303, `/animals/tanks/${tank.id}`);
	},
	feed: async ({ locals, params, request }) => {
		const tank = await getHouseholdRecord(locals, 'habitats', params.tank);
		const formData = await request.formData();
		const { values, error } = parseFeeding(formData);
		if (error) return fail(400, { feedError: error });
		if (!values.food) return fail(400, { feedError: 'Enter what you fed.' });

		const inTank = await locals.pb.collection('animals').getFullList({
			filter: locals.pb.filter('habitat = {:tank}', { tank: tank.id }),
			fields: 'id'
		});
		const chosen = new Set(formData.getAll('animals').map(String));
		const animalIds = inTank.map(({ id }) => id).filter((id) => chosen.has(id));
		if (!animalIds.length) return fail(400, { feedError: 'Select at least one animal.' });

		const result = await logFeedings(locals.pb, { ...values, animalIds });
		if (result.duplicates.length) return fail(409, result);
		throw redirect(303, `/animals/tanks/${tank.id}`);
	},
	addMaintenance: async ({ locals, params, request }) => {
		requireEditor(locals);
		const tank = await getHouseholdRecord(locals, 'habitats', params.tank);
		const title = String((await request.formData()).get('title') ?? '');
		const preset = maintenanceFor(tank.kind).find((item) => item.title === title);
		if (!preset) return fail(400, { taskError: 'Choose a maintenance task.' });

		await locals.pb.collection('tasks').create({
			title: preset.title,
			repeatEvery: preset.every,
			dueDate: `${addDays(new Date().toISOString().slice(0, 10), preset.every)}T00:00:00.000Z`,
			habitat: tank.id,
			household: locals.household.id,
			owner: locals.pb.authStore.record.id,
			completed: false
		});
		throw redirect(303, `/animals/tanks/${tank.id}`);
	},
	edit: async ({ locals, params, request }) => {
		requireEditor(locals);
		const tank = await getHouseholdRecord(locals, 'habitats', params.tank);
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const kind = String(formData.get('kind') ?? '');
		const { values: size, error } = parseTankSize(formData, locals.household.tempUnit);
		const photo = formData.get('photo');

		if (!name || name.length > 100) {
			return fail(400, { editError: 'Enter a tank name of 1–100 characters.' });
		}
		if (!Object.hasOwn(TANK_KINDS, kind)) return fail(400, { editError: 'Choose a tank type.' });
		if (error) return fail(400, { editError: error });

		// Ranges for metrics the form didn't show are kept, in case the type is changed back.
		const targets = { ...(tank.targets ?? {}) };
		for (const metric of metricsFor(tank.kind)) {
			const min = readMetric(formData, `${metric}-min`, metric, locals.household.tempUnit);
			const max = readMetric(formData, `${metric}-max`, metric, locals.household.tempUnit);
			if (min === undefined || max === undefined || (min !== null && max !== null && min > max)) {
				return fail(400, { editError: `Check the ${METRICS[metric].label} range.` });
			}
			if (min === null && max === null) delete targets[metric];
			else targets[metric] = { min, max };
		}

		const update = {
			name,
			kind,
			...size,
			targets,
			notes: String(formData.get('notes') ?? '').trim()
		};
		if (photo instanceof File && photo.size) {
			if (!PHOTO_TYPES.includes(photo.type) || photo.size > 5 * 1024 * 1024) {
				return fail(400, { editError: 'Use a JPEG, PNG or WebP photo under 5 MB.' });
			}
			update.photo = photo;
		}
		await locals.pb.collection('habitats').update(tank.id, update);
		throw redirect(303, `/animals/tanks/${tank.id}`);
	},
	remove: async ({ locals, params }) => {
		requireEditor(locals);
		const tank = await getHouseholdRecord(locals, 'habitats', params.tank);
		// PocketBase clears the tank from its animals and tasks, and deletes its readings.
		await locals.pb.collection('habitats').delete(tank.id);
		throw redirect(303, '/animals/tanks');
	}
};
