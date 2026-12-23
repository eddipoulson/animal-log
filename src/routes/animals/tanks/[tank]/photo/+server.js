import { error } from '@sveltejs/kit';
import { getHouseholdRecord } from '$lib/server/household.js';

// Photos are protected files. Serving them through the app keeps them private to the
// household, and means phones don't need to reach PocketBase directly.
export async function GET({ locals, params, fetch }) {
	const { pb } = locals;
	const habitat = await getHouseholdRecord(locals, 'habitats', params.tank);
	if (!habitat.photo) throw error(404, 'This tank has no photo.');

	const token = await pb.files.getToken();
	const response = await fetch(pb.files.getURL(habitat, habitat.photo, { token, thumb: '800x0' }));
	if (!response.ok) throw error(502, 'Could not load the photo.');

	return new Response(response.body, {
		headers: {
			'Content-Type': response.headers.get('Content-Type') ?? 'image/jpeg',
			'Cache-Control': 'private, max-age=3600',
			'X-Content-Type-Options': 'nosniff'
		}
	});
}
