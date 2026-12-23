import { usesMetric } from '$lib/species.js';

const MAX_CM = 2000;

/** Picks the fields needed to show a tank's size and check it against its animals. */
export const tankSize = ({ kind, size, length, width, height }) => ({
	kind: kind || 'other',
	size,
	length,
	width,
	height
});

/** Reads the TankSizeFields inputs. Measurements arrive in the household's unit, stored in cm. */
export function parseTankSize(formData, tempUnit) {
	const size = String(formData.get('size') ?? '').trim();
	if (size.length > 100) return { error: 'Keep the volume under 100 characters.' };

	const texts = ['length', 'width', 'height'].map((name) =>
		String(formData.get(name) ?? '').trim()
	);
	if (texts.every((text) => !text)) return { values: { size, length: 0, width: 0, height: 0 } };

	const [length, width, height] = texts.map(
		(text) => Math.round(Number(text) * (usesMetric(tempUnit) ? 1 : 2.54) * 100) / 100
	);
	if (![length, width, height].every((cm) => cm > 0 && cm <= MAX_CM)) {
		return { error: 'Enter the length, width and height, or leave all three empty.' };
	}
	return { values: { size, length, width, height } };
}
