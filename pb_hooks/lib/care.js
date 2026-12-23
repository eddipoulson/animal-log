// Shared helpers. PocketBase runs every handler in its own context, so handlers have to
// `require` this file themselves: require(`${__hooks}/lib/care.js`)

function first(app, collection, filter, params, sort) {
	return app.findRecordsByFilter(collection, filter, sort || '', 1, 0, params)[0] || null;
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
	const animal = first(app, 'animals', 'id = {:id}', { id: animalId });
	if (!animal) return;
	const latest = first(
		app,
		'feedings',
		'animal = {:animal} && refused = false',
		{ animal: animalId },
		'-fed'
	);
	animal.set('lastFed', latest ? latest.getString('fed') : '');
	animal.set('lastFood', latest ? latest.getString('food') : '');
	app.save(animal);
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
	app.runInTransaction((tx) => {
		const task = tx.findRecordById('tasks', taskId);
		if (task.getBool('completed') === completed) return;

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

module.exports = { first, membershipFor, displayName, syncLastFed, setTaskCompleted };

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

module.exports.setting = setting;
