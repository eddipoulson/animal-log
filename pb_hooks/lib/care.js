// Shared helpers. PocketBase runs every handler in its own context, so handlers have to
// `require` this file themselves: require(`${__hooks}/lib/care.js`)

function first(app, collection, filter, params, sort) {
	return app.findRecordsByFilter(collection, filter, sort || '', 1, 0, params)[0] || null;
}

// Runs `work` in a transaction, except on PocketHost's JS engine, where one freezes the server as
// soon as two requests overlap (every hook shares one loop there). Requests can still interleave,
// so `work` must not rely on this for correctness: change counters and claim things with single
// SQL statements. That engine's functions have an `.async` twin, which is how we recognise it.
function atomically(app, work) {
	if (typeof app.runInTransaction.async === 'function') work(app);
	else app.runInTransaction(work);
}

// Runs one SQL statement and returns how many rows it changed.
function run(app, sql, params) {
	return app.db().newQuery(sql).bind(params).execute().rowsAffected();
}

function membershipFor(app, userId, householdId) {
	return first(app, 'memberships', 'user = {:user} && household = {:household}', {
		user: userId,
		household: householdId
	});
}

function displayName(membership) {
	return membership.getString('name') || 'Household member';
}

// Keeps the animal's "last fed" summary matching its newest feeding that was actually eaten.
function syncLastFed(app, animalId) {
	const latest = (column) =>
		`COALESCE((SELECT ${column} FROM feedings WHERE animal = {:id} AND refused = FALSE
		 ORDER BY fed DESC LIMIT 1), '')`;
	run(
		app,
		`UPDATE animals SET lastFed = ${latest('fed')}, lastFood = ${latest('food')} WHERE id = {:id}`,
		{ id: animalId }
	);
}

function nextAssignee(app, task) {
	const current = task.getString('assignee');
	if (!task.getBool('rotate')) return current;
	const ids = app
		.findRecordsByFilter('memberships', 'household = {:household}', 'created,id', 0, 0, {
			household: task.getString('household')
		})
		.map((member) => member.id);
	return ids.length ? ids[(ids.indexOf(current) + 1) % ids.length] : '';
}

// Completes or reopens a task. Repeating tasks get their next occurrence on completion, and
// lose it again if the completion is undone.
function setTaskCompleted(app, taskId, completed, name) {
	atomically(app, (tx) => {
		const task = tx.findRecordById('tasks', taskId);
		// Whoever flips it first wins, so a double tap can't create two follow-up tasks.
		const claimed = run(
			tx,
			'UPDATE tasks SET completed = {:completed} WHERE id = {:id} AND completed != {:completed}',
			{ id: taskId, completed: completed }
		);
		if (!claimed) return;

		const now = new Date();
		task.set('completed', completed);
		task.set('completedBy', completed ? name : '');
		task.set('completedAt', completed ? now.toISOString() : '');

		const every = task.getInt('repeatEvery');
		if (completed && every > 0) {
			// Counted from the due date so the rhythm holds, skipping any occurrences already missed.
			const day = 24 * 60 * 60 * 1000;
			const today = Date.parse(now.toISOString().slice(0, 10) + 'T00:00:00.000Z');
			const dueText = task.getString('dueDate').slice(0, 10);
			let due = (dueText ? Date.parse(dueText + 'T00:00:00.000Z') : today) + every * day;
			if (due <= today) due += (Math.floor((today - due) / (every * day)) + 1) * every * day;

			const next = new Record(tx.findCollectionByNameOrId('tasks'));
			for (const field of ['title', 'notes', 'owner', 'household', 'animal', 'habitat']) {
				next.set(field, task.getString(field));
			}
			next.set('repeatEvery', every);
			next.set('rotate', task.getBool('rotate'));
			next.set('assignee', nextAssignee(tx, task));
			next.set('dueDate', new Date(due).toISOString());
			next.set('completed', false);
			tx.save(next);
			task.set('nextTask', next.id);
		} else if (!completed && task.getString('nextTask')) {
			const next = first(tx, 'tasks', 'id = {:id} && completed = false', {
				id: task.getString('nextTask')
			});
			if (next) tx.delete(next);
			task.set('nextTask', '');
		}
		tx.save(task);
	});
}

module.exports = {
	first,
	atomically,
	run,
	membershipFor,
	displayName,
	syncLastFed,
	setTaskCompleted
};

// Reads a setting from the environment, or from the project's .env, which PocketBase doesn't
// load by itself.
function setting(name) {
	const value = $os.getenv(name);
	if (value) return value;
	let text;
	try {
		text = toString($os.readFile(`${__hooks}/../.env`));
	} catch {
		return ''; // No .env, as on a deployed server.
	}
	const line = text.split(/\r?\n/).find((item) => item.startsWith(`${name}=`));
	return line
		? line
				.slice(name.length + 1)
				.trim()
				.replace(/^(["'])(.*)\1$/, '$2')
		: '';
}

// Hands the reminder data to the web app, which works out whose local reminder hour it is and
// sends the pushes, because PocketBase can't do Web Push encryption itself.
function sendReminders(app) {
	const appUrl = setting('APP_URL').replace(/\/$/, '');
	const secret = setting('PUSH_SECRET');
	if (!appUrl || !secret) {
		// Only worth mentioning if somebody is waiting for a reminder.
		if (app.findRecordsByFilter('pushSubscriptions', "id != ''", '', 1, 0).length) {
			console.warn(
				'Care reminders skipped: set APP_URL and PUSH_SECRET in .env or the environment.'
			);
		}
		return { error: 'APP_URL and PUSH_SECRET are not set.' };
	}

	const households = {};
	const loadHousehold = (id) => {
		if (households[id]) return households[id];
		households[id] = {
			animals: app
				.findRecordsByFilter('animals', 'household = {:id}', 'name', 0, 0, { id })
				.map((animal) => ({
					id: animal.id,
					habitat: animal.getString('habitat'),
					name: animal.getString('name'),
					dates: animal.getStringSlice('dates'),
					feedEvery: animal.getInt('feedEvery'),
					lastFed: animal.getString('lastFed')
				})),
			tasks: app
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
					assignee: task.getString('assignee'),
					animal: task.getString('animal'),
					habitat: task.getString('habitat')
				}))
		};
		return households[id];
	};

	const subscriptions = app.findRecordsByFilter('pushSubscriptions', "id != ''", '', 0, 0);
	if (!subscriptions.length) return { sent: 0 };
	const payload = subscriptions.map((subscription) => {
		const memberships = app.findRecordsByFilter('memberships', 'user = {:user}', '', 0, 0, {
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
				household: membership.getString('household'),
				mutedAnimals: membership.getStringSlice('mutedAnimals'),
				mutedHabitats: membership.getStringSlice('mutedHabitats')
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
		return { error: `The web app answered with status ${response.statusCode}.` };
	}
	console.log('Care reminders sent:', response.json.sent);
	// Browsers retire subscriptions; drop the ones their push service says are gone.
	for (const id of response.json.expired || []) {
		const matches = app.findRecordsByFilter('pushSubscriptions', 'id = {:id}', '', 1, 0, { id });
		if (matches.length) app.delete(matches[0]);
	}
	return { sent: response.json.sent };
}

module.exports.setting = setting;
module.exports.sendReminders = sendReminders;
