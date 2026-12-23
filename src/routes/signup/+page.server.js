import { fail, redirect } from '@sveltejs/kit';
import { getSafeReturnPath } from '$lib/server/return-path.js';

export const load = async ({ locals, url }) => {
	const next = getSafeReturnPath(url.searchParams.get('next'), url.origin);
	if (locals.pb.authStore.isValid) throw redirect(303, next);
	return { next };
};

export const actions = {
	default: async ({ locals, request, url }) => {
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const email = String(formData.get('email') ?? '').trim();
		const password = String(formData.get('password') ?? '');
		const passwordConfirm = String(formData.get('passwordConfirm') ?? '');
		const next = getSafeReturnPath(formData.get('next'), url.origin);
		const refuse = (error) => fail(400, { error, name, email });

		if (!name || name.length > 100) return refuse('Enter a name of 1–100 characters.');
		if (!email) return refuse('Enter your email.');
		if (password.length < 8) return refuse('Use a password of at least 8 characters.');
		// PocketBase's limit. It counts bytes, so accented letters and emoji use more than one.
		if (Buffer.byteLength(password) > 71) {
			return refuse('That password is too long. Try a shorter one.');
		}
		if (password !== passwordConfirm) return refuse("The passwords don't match.");

		const users = locals.pb.collection('users');
		try {
			await users.create({ name, email, password, passwordConfirm });
		} catch (error) {
			if (error?.status !== 400) throw error;
			const problems = error.response?.data ?? {};
			if (problems.email?.code === 'validation_not_unique') {
				return refuse('That email already has an account. Sign in instead.');
			}
			if (problems.email) return refuse('Enter a valid email address.');
			return refuse("We couldn't create your account. Check your details and try again.");
		}
		await users.authWithPassword(email, password);

		throw redirect(303, next);
	}
};
