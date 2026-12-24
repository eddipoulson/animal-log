/**
 * For `use:enhance` on forms that redirect back to their own page. SvelteKit doesn't reset a
 * form after a redirect, which would leave the last entry filled in and easy to log twice.
 */
export function clearAfterSave({ formElement }) {
	return async ({ result, update }) => {
		await update();
		if (result.type === 'redirect') formElement.reset();
	};
}

/** Like `clearAfterSave`, for a form that is only shown while adding something. */
export function closeAfterSave(close) {
	return (event) => {
		const finish = clearAfterSave(event);
		return async (outcome) => {
			await finish(outcome);
			if (outcome.result.type === 'redirect') close();
		};
	};
}
