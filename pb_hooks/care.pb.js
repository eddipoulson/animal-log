/// <reference path="../pb_data/types.d.ts" />

// Who logged something is decided here, never taken from the request.
onRecordCreateRequest(
	(event) => {
		const care = require(`${__hooks}/lib/care.js`);
		if (event.auth && event.auth.collection().name === 'users') {
			const collection = event.collection.name;
			const parentField = collection === 'readings' ? 'habitat' : 'animal';
			const parents = collection === 'readings' ? 'habitats' : 'animals';
			const parent = care.first(event.app, parents, 'id = {:id}', {
				id: event.record.getString(parentField)
			});
			const membership =
				parent && care.membershipFor(event.app, event.auth.id, parent.getString('household'));
			event.record.set(
				collection === 'feedings' ? 'fedBy' : 'loggedBy',
				membership ? care.displayName(membership) : ''
			);
		}
		event.next();
	},
	'feedings',
	'readings',
	'careLogs'
);

// Runs for household members and vacation helpers alike.
onRecordCreate((event) => {
	const care = require(`${__hooks}/lib/care.js`);
	const feeding = event.record;
	const original = event.app;
	event.app.runInTransaction((tx) => {
		event.app = tx;
		const item =
			feeding.getString('foodItem') &&
			care.first(tx, 'foodItems', 'id = {:id}', { id: feeding.getString('foodItem') });
		// Record what really left the shelf, so deleting the feeding puts back the same amount.
		const used =
			item && !feeding.getBool('refused')
				? Math.min(feeding.getFloat('foodUsed'), item.getFloat('quantity'))
				: 0;
		feeding.set('foodUsed', used);
		event.next();
		if (used > 0) {
			item.set('quantity', item.getFloat('quantity') - used);
			tx.save(item);
		}
		care.syncLastFed(tx, feeding.getString('animal'));
	});
	event.app = original;
}, 'feedings');

// The request hook, not the model hook: deleting an animal also deletes its feedings, and
// that must not restock food that was really eaten.
onRecordDeleteRequest((event) => {
	const care = require(`${__hooks}/lib/care.js`);
	const feeding = event.record;
	const original = event.app;
	event.app.runInTransaction((tx) => {
		event.app = tx;
		event.next();
		const used = feeding.getFloat('foodUsed');
		const item =
			used > 0 && care.first(tx, 'foodItems', 'id = {:id}', { id: feeding.getString('foodItem') });
		if (item) {
			item.set('quantity', item.getFloat('quantity') + used);
			tx.save(item);
		}
		care.syncLastFed(tx, feeding.getString('animal'));
	});
	event.app = original;
}, 'feedings');

// Any member can complete a task, including feeders, who can't edit tasks directly.
routerAdd(
	'POST',
	'/api/animal-log/tasks/complete',
	(event) => {
		const care = require(`${__hooks}/lib/care.js`);
		const body = event.requestInfo().body || {};
		const task = care.first(event.app, 'tasks', 'id = {:id}', { id: String(body.id || '') });
		const membership =
			task && care.membershipFor(event.app, event.auth.id, task.getString('household'));
		if (!membership) return event.json(404, { error: 'Task not found.' });

		care.setTaskCompleted(
			event.app,
			task.id,
			body.completed === true,
			care.displayName(membership)
		);
		return event.json(200, { success: true });
	},
	$apis.requireAuth('users')
);

// Every hour, hand the reminder data to the web app. It works out whose local reminder hour it
// is and sends the pushes, because PocketBase can't do Web Push encryption itself.
cronAdd('care-reminders', '0 * * * *', () => {
	const { setting } = require(`${__hooks}/lib/care.js`);
	const appUrl = setting('APP_URL').replace(/\/$/, '');
	const secret = setting('PUSH_SECRET');
	if (!appUrl || !secret) {
		// Only worth mentioning if somebody is waiting for a reminder.
		if ($app.findRecordsByFilter('pushSubscriptions', "id != ''", '', 1, 0).length) {
			console.warn('Care reminders skipped: set APP_URL and PUSH_SECRET in .env or the environment.');
		}
		return;
	}

	const households = {};
	const loadHousehold = (id) => {
		if (households[id]) return households[id];
		households[id] = {
			animals: $app
				.findRecordsByFilter('animals', 'household = {:id}', 'name', 0, 0, { id })
				.map((animal) => ({
					name: animal.getString('name'),
					dates: animal.getStringSlice('dates'),
					feedEvery: animal.getInt('feedEvery'),
					lastFed: animal.getString('lastFed')
				})),
			tasks: $app
				.findRecordsByFilter(
					'tasks',
					"household = {:id} && completed = false && dueDate != ''",
					'dueDate',
					0,
					0,
					{ id }
				)
				.map((task) => ({
					title: task.getString('title'),
					dueDate: task.getString('dueDate'),
					assignee: task.getString('assignee')
				}))
		};
		return households[id];
	};

	const subscriptions = $app.findRecordsByFilter('pushSubscriptions', "id != ''", '', 0, 0);
	if (!subscriptions.length) return;
	const payload = subscriptions.map((subscription) => {
		const memberships = $app.findRecordsByFilter('memberships', 'user = {:user}', '', 0, 0, {
			user: subscription.getString('user')
		});
		for (const membership of memberships) loadHousehold(membership.getString('household'));
		return {
			id: subscription.id,
			endpoint: subscription.getString('endpoint'),
			keys: JSON.parse(subscription.getString('keys') || '{}'),
			timeZone: subscription.getString('timeZone'),
			hour: subscription.getInt('hour'),
			memberships: memberships.map((membership) => ({
				id: membership.id,
				household: membership.getString('household')
			}))
		};
	});

	const response = $http.send({
		url: `${appUrl}/api/push/run`,
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
		body: JSON.stringify({ subscriptions: payload, households }),
		timeout: 60
	});
	if (response.statusCode !== 200) {
		console.error('Care reminders failed with status', response.statusCode);
		return;
	}
	console.log('Care reminders sent:', response.json.sent);
	// Browsers retire subscriptions; drop the ones their push service says are gone.
	for (const id of response.json.expired || []) {
		const matches = $app.findRecordsByFilter('pushSubscriptions', 'id = {:id}', '', 1, 0, { id });
		if (matches.length) $app.delete(matches[0]);
	}
});

// A care link must cover at least one animal, so links that only covered this one go with it.
// Without this, PocketBase refuses to delete the animal.
onRecordDelete((event) => {
	const shares = event.app.findRecordsByFilter(
		'careShares',
		'sharedAnimals.id ?= {:id}',
		'',
		0,
		0,
		{ id: event.record.id }
	);
	for (const share of shares) {
		if (share.getStringSlice('sharedAnimals').length === 1) event.app.delete(share);
	}
	event.next();
}, 'animals');
