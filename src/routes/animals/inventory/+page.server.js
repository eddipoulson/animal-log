import { fail, redirect } from '@sveltejs/kit';
import { getHouseholdRecord, listHousehold, requireEditor } from '$lib/server/household.js';

export async function load({ locals }) {
	const items = await listHousehold(locals, 'foodItems', { sort: 'name' });
	return {
		items: items.map(({ id, name, unit, quantity, lowAt }) => ({ id, name, unit, quantity, lowAt }))
	};
}

function readAmount(formData, field) {
	const value = Number(formData.get(field) || 0);
	return Number.isFinite(value) && value >= 0 ? value : null;
}

export const actions = {
	add: async ({ locals, request }) => {
		requireEditor(locals);
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const unit = String(formData.get('unit') ?? '').trim();
		const quantity = readAmount(formData, 'quantity');
		const lowAt = readAmount(formData, 'lowAt');
		if (!name || name.length > 100) {
			return fail(400, { error: 'Enter a name of 1–100 characters.' });
		}
		if (unit.length > 30) return fail(400, { error: 'Keep the unit under 30 characters.' });
		if (quantity === null || lowAt === null) {
			return fail(400, { error: 'Amounts must be 0 or more.' });
		}

		await locals.pb.collection('foodItems').create({
			name,
			unit,
			quantity,
			lowAt,
			household: locals.household.id
		});
		throw redirect(303, '/animals/inventory');
	},
	restock: async ({ locals, request }) => {
		requireEditor(locals);
		const formData = await request.formData();
		const item = await getHouseholdRecord(locals, 'foodItems', formData.get('id'));
		const amount = Number(formData.get('amount'));
		if (!Number.isFinite(amount) || !amount) {
			return fail(400, { error: 'Enter how much to add, or a negative number to take away.' });
		}
		// "+" adjusts in the database, so a feeding logged at the same moment isn't lost.
		const change = Math.max(amount, -item.quantity);
		await locals.pb.collection('foodItems').update(item.id, { 'quantity+': change });
		throw redirect(303, '/animals/inventory');
	},
	remove: async ({ locals, request }) => {
		requireEditor(locals);
		const item = await getHouseholdRecord(
			locals,
			'foodItems',
			(await request.formData()).get('id')
		);
		await locals.pb.collection('foodItems').delete(item.id);
		throw redirect(303, '/animals/inventory');
	}
};
