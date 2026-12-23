const DUPLICATE_WINDOW_MS = 4 * 60 * 60 * 1000;

const toFilterDate = (time) => new Date(time).toISOString().replace('T', ' ');

/**
 * Logs one feeding per animal. If any of them was already fed within a few hours, nothing is
 * saved and the earlier feedings are returned, unless `confirm` names exactly these animals.
 */
export async function logFeedings(pb, { animalIds, confirm, ...feeding }) {
	const key = [...animalIds].sort().join(',');
	if (!feeding.refused && confirm !== key) {
		const fed = Date.parse(feeding.fed);
		const params = {
			from: toFilterDate(fed - DUPLICATE_WINDOW_MS),
			to: toFilterDate(fed + DUPLICATE_WINDOW_MS)
		};
		const matchAnimals = animalIds.map((id) => pb.filter('animal = {:id}', { id })).join(' || ');
		const recent = await pb.collection('feedings').getFullList({
			filter: `(${matchAnimals}) && ${pb.filter('refused = false && fed >= {:from} && fed <= {:to}', params)}`,
			sort: '-fed',
			expand: 'animal'
		});
		if (recent.length) {
			const newest = new Map();
			for (const item of recent) if (!newest.has(item.animal)) newest.set(item.animal, item);
			return {
				duplicates: [...newest.values()].map((item) => ({
					animal: item.animal,
					animalName: item.expand?.animal?.name ?? 'This animal',
					food: item.food,
					fed: item.fed,
					fedBy: item.fedBy
				})),
				confirm: key
			};
		}
	}

	const batch = [];
	for (const animal of animalIds)
		batch.push(pb.collection('feedings').create({ ...feeding, animal }));
	await Promise.all(batch);
	return { duplicates: [] };
}

/** Reads the fields every feeding form shares. */
export function parseFeeding(formData) {
	const food = String(formData.get('food') ?? '').trim();
	const amount = String(formData.get('amount') ?? '').trim();
	const fedInput = String(formData.get('fed') ?? '');
	const date = fedInput ? new Date(fedInput) : new Date();

	if (food.length > 200) return { error: 'Keep the food under 200 characters.' };
	if (amount.length > 100) return { error: 'Keep the amount under 100 characters.' };
	if (Number.isNaN(date.getTime()) || (fedInput && date.toISOString() !== fedInput)) {
		return { error: 'Choose a valid feeding date and time.' };
	}
	return {
		values: {
			food,
			amount,
			fed: date.toISOString(),
			refused: formData.get('refused') === 'on',
			confirm: String(formData.get('confirm') ?? '')
		}
	};
}
