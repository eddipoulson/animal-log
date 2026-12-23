/// <reference path="../pb_data/types.d.ts" />
// The hosted database was built by hand in the PocketBase admin, so none of this project's
// migrations are recorded there and the first one would fail with "name must be unique".
// This runs before all of them. It brings such a database in line with what they would have
// produced and records them as applied. Everywhere else it does nothing.
migrate(
	(app) => {
		const covered = [
			'1733274447_created_animals.js',
			'1733274459_updated_animals.js',
			'1733274502_created_feedings.js',
			'1733274519_updated_animals.js',
			'1733274527_updated_feedings.js',
			'1733351923_updated_users.js',
			'1733860834_updated_feedings.js',
			'1736923673_updated_animals.js',
			'1768960928_updated_users.js',
			'1768960936_updated_users.js',
			'1768961160_updated_users.js',
			'1768961170_updated_users.js',
			'1770791206_created_tasks.js',
			'1770791219_updated_tasks.js',
			'1795000000_updated_tasks.js',
			'1795100000_add_tanks_and_vacation_shares.js'
		];

		const found = arrayOf(new DynamicModel({ name: '' }));
		app
			.db()
			.newQuery(
				`SELECT name FROM _collections WHERE name = 'animals'
				 AND NOT EXISTS (SELECT 1 FROM _migrations WHERE file = '${covered[0]}')`
			)
			.all(found);
		if (!found.length) return;

		const update = (name, change) => {
			const collection = app.findCollectionByNameOrId(name);
			change(collection.fields, collection);
			app.save(collection);
		};
		const set = (fields, name, options) => {
			const field = fields.getByName(name);
			for (const key of Object.keys(options)) field[key] = options[key];
		};

		update('animals', (fields) => {
			set(fields, 'name', { required: true });
			if (!fields.getByName('quantity')) {
				fields.add(
					new Field({ type: 'number', name: 'quantity', min: 1, max: 10000, onlyInt: true })
				);
			}
		});
		app
			.db()
			.newQuery('UPDATE animals SET quantity = 1 WHERE quantity IS NULL OR quantity <= 0')
			.execute();
		update('feedings', (fields) => {
			set(fields, 'animal', { required: true, cascadeDelete: true });
			set(fields, 'fedBy', { max: 100 });
		});
		update('habitats', (fields) => {
			set(fields, 'name', { min: 1, max: 100 });
			set(fields, 'owner', { required: true, minSelect: 1 });
			if (!fields.getByName('notes')) fields.add(new Field({ type: 'text', name: 'notes' }));
		});
		update('tasks', (fields) => {
			set(fields, 'title', { min: 1 });
			set(fields, 'owner', { minSelect: 1 });
			set(fields, 'completedBy', { max: 100 });
			// Renaming the misspelled field keeps its values.
			if (fields.getByName('completeAt')) set(fields, 'completeAt', { name: 'completedAt' });
		});
		update('careShares', (fields, collection) => {
			set(fields, 'tokenHash', { min: 64, max: 64, pattern: '^[a-f0-9]{64}$', hidden: true });
			set(fields, 'owner', { minSelect: 1 });
			set(fields, 'sharedAnimals', { minSelect: 1, maxSelect: 100 });
			if (!collection.indexes.length) {
				collection.indexes = [
					'CREATE UNIQUE INDEX idx_care_shares_token_hash ON careShares (tokenHash)'
				];
			}
		});

		for (const file of covered) {
			app
				.db()
				.newQuery('INSERT INTO _migrations (file, applied) VALUES ({:file}, {:applied})')
				.bind({ file, applied: Date.now() * 1000 })
				.execute();
		}
	},
	() => {
		// The hand-built layout isn't worth restoring; use a backup instead.
	}
);
