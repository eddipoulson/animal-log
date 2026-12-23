import { DAYS_OF_WEEK } from '$lib/dates.js';

/** Reads the add and edit animal forms. The edit form has no name field. */
export function parseAnimal(formData) {
	const description = String(formData.get('description') ?? '').trim();
	const quantity = Number(formData.get('quantity') || 1);
	const useInterval = formData.get('schedule') === 'interval';
	const feedEvery = useInterval ? Number(formData.get('feedEvery')) : 0;

	if (!description || !Number.isInteger(quantity) || quantity < 1 || quantity > 10000) {
		return { error: 'Enter a type and whole-number quantity between 1 and 10,000.' };
	}
	if (useInterval && (!Number.isInteger(feedEvery) || feedEvery < 1 || feedEvery > 365)) {
		return { error: 'Enter a feeding interval between 1 and 365 days.' };
	}
	return {
		values: {
			description,
			quantity,
			feedEvery,
			juvenile: formData.has('juvenile'),
			habitat: String(formData.get('habitat') ?? ''),
			dates: useInterval ? [] : DAYS_OF_WEEK.filter((day) => formData.getAll(day).includes(day))
		}
	};
}
