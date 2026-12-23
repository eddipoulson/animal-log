export function getSafeReturnPath(path, origin) {
	if (
		typeof path !== 'string' ||
		!path.startsWith('/') ||
		path.startsWith('//') ||
		path.includes('\\')
	) {
		return '/';
	}

	const target = new URL(path, origin);
	return target.origin === origin ? `${target.pathname}${target.search}${target.hash}` : '/';
}
