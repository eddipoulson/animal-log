export const load = async ({ locals }) => {
	const user = locals.pb.authStore.model;

	return { user: structuredClone(user), household: locals.household ?? null };
};
