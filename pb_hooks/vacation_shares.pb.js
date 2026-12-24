routerAdd(
	'POST',
	'/api/animal-log/vacation-share/create',
	(event) => {
		const body = event.requestInfo().body || {};
		const groupIds = Array.isArray(body.groupIds) ? [...new Set(body.groupIds)] : [];
		const permission = String(body.permission || '');
		if (
			!groupIds.length ||
			groupIds.length > 100 ||
			groupIds.some((id) => !/^[a-z0-9]{15}$/.test(id))
		) {
			return event.json(400, { error: 'Choose valid animals.' });
		}
		if (!['feeding_and_tasks', 'feeding_only', 'view_only'].includes(permission)) {
			return event.json(400, { error: 'Choose a valid link permission.' });
		}
		// Anyone helping for longer than this should join the household instead.
		const days = Number(body.days || 7);
		if (!Number.isInteger(days) || days < 1 || days > 90) {
			return event.json(400, { error: 'Choose a whole number of days from 1 to 90.' });
		}

		const care = require(`${__hooks}/lib/care.js`);
		const membership = care.membershipFor(event.app, event.auth.id, String(body.household || ''));
		if (!membership || membership.getString('role') === 'feeder') {
			return event.json(403, { error: 'You can’t create care links for this household.' });
		}
		const householdId = membership.getString('household');
		const groups = event.app
			.findRecordsByIds('animals', groupIds)
			.filter((animal) => animal.getString('household') === householdId);
		if (groups.length !== groupIds.length) {
			return event.json(400, { error: 'Choose only animals in your household.' });
		}

		const token = $security.randomString(48);
		const share = new Record(event.app.findCollectionByNameOrId('careShares'));
		share.set('tokenHash', $security.sha256(token));
		share.set('owner', event.auth.id);
		share.set('household', householdId);
		share.set('sharedAnimals', groupIds);
		share.set('expiresAt', new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString());
		share.set('permission', permission);
		share.set('revoked', false);
		event.app.save(share);

		return event.json(200, { token: token });
	},
	$apis.requireAuth('users')
);

routerAdd('GET', '/api/animal-log/vacation-share', (event) => {
	const token = event.request.header.get('X-Care-Share-Token') || '';
	if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
		return event.json(404, { error: 'Care link not found.' });
	}

	const matches = event.app.findRecordsByFilter('careShares', 'tokenHash = {:hash}', '', 1, 0, {
		hash: $security.sha256(token)
	});
	if (!matches.length) return event.json(404, { error: 'Care link not found.' });

	const share = matches[0];
	if (share.getBool('revoked') || Date.parse(share.getString('expiresAt')) <= Date.now()) {
		return event.json(410, { error: 'This care link has expired or was revoked.' });
	}

	const householdId = share.getString('household');
	const groups = event.app
		.findRecordsByIds('animals', share.getStringSlice('sharedAnimals'))
		.filter((animal) => animal.getString('household') === householdId);
	const permission = share.getString('permission');
	const publicTask = (task) => ({
		id: task.id,
		title: task.getString('title'),
		notes: task.getString('notes'),
		dueDate: task.getString('dueDate'),
		completed: task.getBool('completed'),
		completedBy: task.getString('completedBy'),
		completedAt: task.getString('completedAt')
	});
	const publicGroups = groups.map((animal) => {
		const id = animal.id;
		const habitatId = animal.getString('habitat');
		const habitats = habitatId
			? event.app.findRecordsByFilter(
					'habitats',
					'id = {:id} && household = {:household}',
					'',
					1,
					0,
					{ id: habitatId, household: householdId }
				)
			: [];
		const feedings = event.app.findRecordsByFilter('feedings', 'animal = {:animal}', '-fed', 5, 0, {
			animal: id
		});
		const tasks = event.app.findRecordsByFilter(
			'tasks',
			'animal = {:animal} && household = {:household}',
			'completed,dueDate,title',
			50,
			0,
			{ animal: id, household: householdId }
		);

		return {
			id: id,
			name: animal.getString('name'),
			description: animal.getString('description'),
			quantity: animal.getInt('quantity') || 1,
			dates: animal.getStringSlice('dates'),
			feedEvery: animal.getInt('feedEvery'),
			habitatName: habitats.length ? habitats[0].getString('name') : '',
			feedings: feedings.map((feeding) => ({
				food: feeding.getString('food'),
				fed: feeding.getString('fed'),
				fedBy: feeding.getString('fedBy'),
				refused: feeding.getBool('refused')
			})),
			tasks: tasks.map(publicTask),
			canLogFeedings: permission !== 'view_only',
			canCompleteTasks: permission === 'feeding_and_tasks'
		};
	});

	// Chores for the tanks the shared animals live in, such as water changes.
	const tankIds = [...new Set(groups.map((animal) => animal.getString('habitat')).filter(Boolean))];
	const tanks = event.app
		.findRecordsByIds('habitats', tankIds)
		.filter((tank) => tank.getString('household') === householdId)
		.map((tank) => ({
			id: tank.id,
			name: tank.getString('name'),
			tasks: event.app
				.findRecordsByFilter(
					'tasks',
					'habitat = {:habitat} && household = {:household}',
					'completed,dueDate,title',
					50,
					0,
					{ habitat: tank.id, household: householdId }
				)
				.map(publicTask),
			canCompleteTasks: permission === 'feeding_and_tasks'
		}))
		.filter((tank) => tank.tasks.length);

	return event.json(200, {
		permission: permission,
		expiresAt: share.getString('expiresAt'),
		groups: publicGroups,
		tanks: tanks
	});
});

routerAdd('POST', '/api/animal-log/vacation-share', (event) => {
	const token = event.request.header.get('X-Care-Share-Token') || '';
	if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
		return event.json(404, { error: 'Care link not found.' });
	}

	const matches = event.app.findRecordsByFilter('careShares', 'tokenHash = {:hash}', '', 1, 0, {
		hash: $security.sha256(token)
	});
	if (!matches.length) return event.json(404, { error: 'Care link not found.' });

	const share = matches[0];
	if (share.getBool('revoked') || Date.parse(share.getString('expiresAt')) <= Date.now()) {
		return event.json(410, { error: 'This care link has expired or was revoked.' });
	}

	const body = event.requestInfo().body || {};
	const visitorName = String(body.visitorName || '')
		.trim()
		.slice(0, 100);
	if (!visitorName) return event.json(400, { error: 'Enter your name before logging care.' });

	const householdId = share.getString('household');
	const groups = event.app
		.findRecordsByIds('animals', share.getStringSlice('sharedAnimals'))
		.filter((animal) => animal.getString('household') === householdId);
	const permission = share.getString('permission');
	if (body.action === 'feed') {
		if (permission === 'view_only') return event.json(403, { error: 'This link is view-only.' });
		const group = groups.find((animal) => animal.id === body.animalId);
		if (!group) return event.json(404, { error: 'That animal is not included in this link.' });
		const food = String(body.food || '').trim();
		if (!food || food.length > 200) {
			return event.json(400, { error: 'Enter what you fed (up to 200 characters).' });
		}

		// Matches the 4-hour check household members get in src/lib/server/feedings.js.
		if (body.confirm !== group.id) {
			const since = new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString().replace('T', ' ');
			const recent = event.app.findRecordsByFilter(
				'feedings',
				'animal = {:animal} && refused = false && fed >= {:since}',
				'-fed',
				1,
				0,
				{ animal: group.id, since: since }
			);
			if (recent.length) {
				return event.json(409, {
					error: 'This animal was already fed recently.',
					duplicate: {
						animal: group.id,
						animalName: group.getString('name'),
						food: recent[0].getString('food'),
						fed: recent[0].getString('fed'),
						fedBy: recent[0].getString('fedBy')
					}
				});
			}
		}

		// The feedings hook updates the animal's last-fed summary.
		const feeding = new Record(event.app.findCollectionByNameOrId('feedings'));
		feeding.set('animal', group.id);
		feeding.set('food', food);
		feeding.set('fed', new Date().toISOString());
		feeding.set('fedBy', visitorName);
		event.app.save(feeding);

		return event.json(200, { success: true });
	}

	if (body.action === 'completeTask') {
		if (permission !== 'feeding_and_tasks') {
			return event.json(403, { error: 'This link does not allow completing tasks.' });
		}
		if (typeof body.taskId !== 'string' || !/^[a-z0-9]{15}$/.test(body.taskId)) {
			return event.json(400, { error: 'Choose a valid care task.' });
		}

		const tasks = event.app.findRecordsByFilter(
			'tasks',
			'id = {:id} && household = {:household}',
			'',
			1,
			0,
			{ id: body.taskId, household: householdId }
		);
		// The task has to be for a shared animal, or for a tank one of them lives in.
		const isShared =
			tasks.length &&
			groups.some((animal) => {
				const tank = animal.getString('habitat');
				return (
					animal.id === tasks[0].getString('animal') ||
					(tank && tank === tasks[0].getString('habitat'))
				);
			});
		if (!isShared) return event.json(404, { error: 'Care task not found.' });

		const care = require(`${__hooks}/lib/care.js`);
		care.setTaskCompleted(event.app, tasks[0].id, true, visitorName);

		return event.json(200, { success: true });
	}

	return event.json(400, { error: 'Unsupported care action.' });
});
