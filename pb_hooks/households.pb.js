/// <reference path="../pb_data/types.d.ts" />

// Gives a user their first household. Safe to call repeatedly.
routerAdd(
	'POST',
	'/api/animal-log/household/ensure',
	(event) => {
		const app = event.app;
		const hasHousehold = () =>
			app.findRecordsByFilter('memberships', 'user = {:user}', '', 1, 0, { user: event.auth.id })
				.length > 0;
		if (hasHousehold()) return event.json(200, { success: true });

		const name = event.auth.getString('name').trim().slice(0, 80);
		const household = new Record(app.findCollectionByNameOrId('households'));
		household.set('name', name ? `${name}'s household` : 'My household');
		household.set('tempUnit', 'F');
		app.save(household);

		const membership = new Record(app.findCollectionByNameOrId('memberships'));
		// Reusing the user's id means that of several overlapping requests, only one can succeed.
		membership.set('id', event.auth.id);
		membership.set('household', household.id);
		membership.set('user', event.auth.id);
		membership.set('role', 'owner');
		membership.set('name', name);
		try {
			app.save(membership);
		} catch (error) {
			app.delete(household);
			if (!hasHousehold()) throw error;
		}
		return event.json(200, { success: true });
	},
	$apis.requireAuth('users')
);

routerAdd(
	'POST',
	'/api/animal-log/household/invite',
	(event) => {
		const care = require(`${__hooks}/lib/care.js`);
		const body = event.requestInfo().body || {};
		const role = String(body.role || '');
		if (!['owner', 'member', 'feeder'].includes(role)) {
			return event.json(400, { error: 'Choose a role.' });
		}
		const membership = care.membershipFor(event.app, event.auth.id, String(body.household || ''));
		if (!membership || membership.getString('role') !== 'owner') {
			return event.json(403, { error: 'Only household owners can invite people.' });
		}

		const token = $security.randomString(48);
		const invite = new Record(event.app.findCollectionByNameOrId('householdInvites'));
		invite.set('household', membership.getString('household'));
		invite.set('role', role);
		invite.set('tokenHash', $security.sha256(token));
		invite.set('expiresAt', new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString());
		event.app.save(invite);
		return event.json(200, { token: token });
	},
	$apis.requireAuth('users')
);

// Without `accept`, only describes the invite. With it, joins and uses the invite up.
routerAdd(
	'POST',
	'/api/animal-log/household/join',
	(event) => {
		const care = require(`${__hooks}/lib/care.js`);
		const body = event.requestInfo().body || {};
		let status = 404;
		let result = { error: 'This invite has expired or was already used.' };

		care.atomically(event.app, (tx) => {
			const invite = care.first(tx, 'householdInvites', 'tokenHash = {:hash}', {
				hash: $security.sha256(String(body.token || ''))
			});
			if (!invite || Date.parse(invite.getString('expiresAt')) <= Date.now()) return;

			const household = tx.findRecordById('households', invite.getString('household'));
			const existing = care.membershipFor(tx, event.auth.id, household.id);
			status = 200;
			result = {
				household: household.id,
				name: household.getString('name'),
				role: invite.getString('role'),
				alreadyMember: !!existing
			};
			// Someone who already belongs shouldn't burn an invite meant for somebody else.
			if (body.accept !== true || existing) return;

			const name = String(body.name || '')
				.trim()
				.slice(0, 100);
			if (!name) {
				status = 400;
				result = { error: 'Enter the name your household will see.' };
				return;
			}
			// Deleting it first means two people can't both use the same invite.
			if (!care.run(tx, 'DELETE FROM householdInvites WHERE id = {:id}', { id: invite.id })) {
				status = 404;
				result = { error: 'This invite has expired or was already used.' };
				return;
			}
			const membership = new Record(tx.findCollectionByNameOrId('memberships'));
			membership.set('household', household.id);
			membership.set('user', event.auth.id);
			membership.set('role', invite.getString('role'));
			membership.set('name', name);
			tx.save(membership);
		});
		return event.json(status, result);
	},
	$apis.requireAuth('users')
);

// Owners change roles and remove people. Anyone can rename themselves or leave.
routerAdd(
	'POST',
	'/api/animal-log/household/member',
	(event) => {
		const care = require(`${__hooks}/lib/care.js`);
		const body = event.requestInfo().body || {};
		let status = 200;
		let result = { success: true };
		const refuse = (code, error) => {
			status = code;
			result = { error: error };
		};

		care.atomically(event.app, (tx) => {
			const target = care.first(tx, 'memberships', 'id = {:id}', { id: String(body.id || '') });
			const actor = target && care.membershipFor(tx, event.auth.id, target.getString('household'));
			if (!actor) return refuse(404, 'Member not found.');
			const isOwner = actor.getString('role') === 'owner';
			const isSelf = actor.id === target.id;

			if (body.action === 'rename') {
				const name = String(body.name || '').trim();
				if (!isSelf) return refuse(403, 'You can only change your own name.');
				if (!name || name.length > 100) return refuse(400, 'Enter a name of 1–100 characters.');
				target.set('name', name);
				tx.save(target);
				return;
			}

			if (!['role', 'remove'].includes(body.action)) return refuse(400, 'Unsupported action.');
			if (!isOwner && !(isSelf && body.action === 'remove')) {
				return refuse(403, 'Only household owners can do that.');
			}
			if (body.action === 'role' && !['owner', 'member', 'feeder'].includes(body.role)) {
				return refuse(400, 'Choose a role.');
			}
			const losesOwner =
				target.getString('role') === 'owner' && (body.action === 'remove' || body.role !== 'owner');
			if (losesOwner) {
				const owners = tx.findRecordsByFilter(
					'memberships',
					"household = {:household} && role = 'owner'",
					'',
					2,
					0,
					{ household: target.getString('household') }
				);
				if (owners.length < 2) {
					return refuse(
						400,
						'A household needs at least one owner. Make someone else an owner first.'
					);
				}
			}
			if (body.action === 'remove') tx.delete(target);
			else {
				target.set('role', body.role);
				tx.save(target);
			}
		});
		return event.json(status, result);
	},
	$apis.requireAuth('users')
);

// Saves which animals and tanks the caller doesn't want reminders about. Only affects them.
routerAdd(
	'POST',
	'/api/animal-log/household/mutes',
	(event) => {
		const care = require(`${__hooks}/lib/care.js`);
		const body = event.requestInfo().body || {};
		const membership = care.membershipFor(event.app, event.auth.id, String(body.household || ''));
		if (!membership) return event.json(404, { error: 'Household not found.' });

		// Anything deleted since the page was opened is dropped rather than refused.
		const inHousehold = (collection, ids) => {
			const wanted = Array.isArray(ids) ? ids.map(String) : [];
			return event.app
				.findRecordsByFilter(collection, 'household = {:household}', '', 0, 0, {
					household: membership.getString('household')
				})
				.map((record) => record.id)
				.filter((id) => wanted.includes(id));
		};
		membership.set('mutedAnimals', inHousehold('animals', body.animals));
		membership.set('mutedHabitats', inHousehold('habitats', body.habitats));
		event.app.save(membership);
		return event.json(200, { success: true });
	},
	$apis.requireAuth('users')
);
