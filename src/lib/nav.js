import { Home, ListChecks, PawPrint, Users, UtensilsCrossed } from 'lucide-svelte';

/** The main menu. Pages that belong together share an item and are switched between with tabs. */
export const NAV = [
	{ href: '/', label: 'Home', icon: Home },
	{
		href: '/animals',
		label: 'Animals',
		icon: PawPrint,
		tabs: [
			{ href: '/animals', label: 'Animals' },
			{ href: '/animals/tanks', label: 'Tanks' },
			{ href: '/animals/inventory', label: 'Food stock' }
		]
	},
	{ href: '/animals/add-food', label: 'Feed', icon: UtensilsCrossed },
	{ href: '/animals/tasks', label: 'Tasks', icon: ListChecks },
	{
		href: '/animals/household',
		label: 'Household',
		icon: Users,
		tabs: [
			{ href: '/animals/household', label: 'People & settings' },
			{ href: '/animals/share', label: 'Share care', editorOnly: true }
		]
	}
];

/** The menu item a page belongs to: the one with the longest matching address. */
export function activeItem(pathname) {
	let best = null;
	let length = 0;
	for (const item of NAV) {
		for (const { href } of item.tabs ?? [item]) {
			const matches = pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));
			if (matches && href.length > length) {
				best = item;
				length = href.length;
			}
		}
	}
	return best;
}
