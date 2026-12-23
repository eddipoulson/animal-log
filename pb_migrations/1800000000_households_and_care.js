/// <reference path="../pb_data/types.d.ts" />
// Moves ownership from single users to households, and adds the collections behind tank
// readings, care logs, food inventory, invites and push reminders.
migrate(
	(app) => {
		const USERS = '_pb_users_auth_';
		const ANIMALS = 'pbc_121574967';
		// Looked up because a hand-built database has a different id.
		const HABITATS = app.findCollectionByNameOrId('habitats').id;
		const HOUSEHOLDS = 'pbc_8000000001';
		const MEMBERSHIPS = 'pbc_8000000002';
		const FOOD = 'pbc_8000000006';

		// Any member of the household held in `field`.
		const member = (field) =>
			`@collection.memberships.user ?= @request.auth.id && @collection.memberships.household ?= ${field}`;
		// Owners and members, but not feeders.
		const editor = (field) =>
			`${member(field)} && (@collection.memberships.role ?= 'owner' || @collection.memberships.role ?= 'member')`;
		const owner = (field) => `${member(field)} && @collection.memberships.role ?= 'owner'`;

		const relation = (name, collectionId, options = {}) => ({
			type: 'relation',
			name,
			collectionId,
			maxSelect: 1,
			cascadeDelete: false,
			required: false,
			...options
		});
		const stamps = () => [
			{ type: 'autodate', name: 'created', onCreate: true, onUpdate: false },
			{ type: 'autodate', name: 'updated', onCreate: true, onUpdate: true }
		];
		const create = (config) => {
			const collection = new Collection({
				type: 'base',
				listRule: null,
				viewRule: null,
				createRule: null,
				updateRule: null,
				deleteRule: null,
				...config,
				fields: [...config.fields, ...stamps()]
			});
			app.save(collection);
			return collection;
		};

		// --- Households -------------------------------------------------------------------
		const households = create({
			id: HOUSEHOLDS,
			name: 'households',
			fields: [
				{ type: 'text', name: 'name', required: true, min: 1, max: 100 },
				{ type: 'select', name: 'tempUnit', maxSelect: 1, values: ['F', 'C'] }
			]
		});
		// Memberships are only written by the household endpoints in pb_hooks.
		create({
			id: MEMBERSHIPS,
			name: 'memberships',
			fields: [
				relation('household', HOUSEHOLDS, { required: true, cascadeDelete: true }),
				relation('user', USERS, { required: true, cascadeDelete: true }),
				{
					type: 'select',
					name: 'role',
					required: true,
					maxSelect: 1,
					values: ['owner', 'member', 'feeder']
				},
				{ type: 'text', name: 'name', max: 100 }
			],
			indexes: [
				'CREATE UNIQUE INDEX idx_memberships_household_user ON memberships (household, user)',
				'CREATE INDEX idx_memberships_user ON memberships (user)'
			]
		});
		const memberships = app.findCollectionByNameOrId(MEMBERSHIPS);
		memberships.listRule = member('household');
		memberships.viewRule = member('household');
		app.save(memberships);
		households.listRule = member('id');
		households.viewRule = member('id');
		households.updateRule = owner('id');
		app.save(households);

		create({
			id: 'pbc_8000000003',
			name: 'householdInvites',
			fields: [
				relation('household', HOUSEHOLDS, { required: true, cascadeDelete: true }),
				{
					type: 'select',
					name: 'role',
					required: true,
					maxSelect: 1,
					values: ['owner', 'member', 'feeder']
				},
				{ type: 'text', name: 'tokenHash', required: true, hidden: true, min: 64, max: 64 },
				{ type: 'date', name: 'expiresAt', required: true }
			],
			indexes: ['CREATE UNIQUE INDEX idx_household_invites_token ON householdInvites (tokenHash)'],
			listRule: owner('household'),
			viewRule: owner('household'),
			deleteRule: owner('household')
		});

		// --- Existing collections ----------------------------------------------------------
		const addFields = (name, fields) => {
			const collection = app.findCollectionByNameOrId(name);
			for (const field of fields) collection.fields.add(new Field(field));
			app.save(collection);
		};
		const household = () =>
			relation('household', HOUSEHOLDS, { required: true, cascadeDelete: true });
		addFields('habitats', [
			household(),
			{
				type: 'select',
				name: 'kind',
				maxSelect: 1,
				values: ['freshwater', 'saltwater', 'terrarium', 'paludarium', 'other']
			},
			{ type: 'text', name: 'size', max: 100 },
			{ type: 'json', name: 'targets', maxSize: 5000 },
			{
				type: 'file',
				name: 'photo',
				maxSelect: 1,
				maxSize: 5242880,
				mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
				thumbs: ['800x0'],
				protected: true
			}
		]);
		addFields('animals', [
			household(),
			{ type: 'number', name: 'feedEvery', min: 0, max: 365, onlyInt: true },
			{ type: 'text', name: 'lastFood' }
		]);

		// --- New care collections ----------------------------------------------------------
		create({
			id: 'pbc_8000000004',
			name: 'readings',
			fields: [
				relation('habitat', HABITATS, { required: true, cascadeDelete: true }),
				{
					type: 'select',
					name: 'metric',
					required: true,
					maxSelect: 1,
					values: ['temperature', 'humidity', 'ph', 'ammonia', 'nitrite', 'nitrate', 'salinity']
				},
				// Not required, because PocketBase treats 0 as blank and 0 is a good ammonia reading.
				{ type: 'number', name: 'value' },
				{ type: 'date', name: 'takenAt', required: true },
				{ type: 'text', name: 'loggedBy', max: 100 }
			],
			indexes: ['CREATE INDEX idx_readings_habitat_taken ON readings (habitat, takenAt)'],
			listRule: member('habitat.household'),
			viewRule: member('habitat.household'),
			createRule: member('habitat.household'),
			deleteRule: editor('habitat.household')
		});
		create({
			id: 'pbc_8000000005',
			name: 'careLogs',
			fields: [
				relation('animal', ANIMALS, { required: true, cascadeDelete: true }),
				{
					type: 'select',
					name: 'kind',
					required: true,
					maxSelect: 1,
					values: ['weight', 'shed', 'medication', 'vet', 'note']
				},
				{ type: 'number', name: 'grams', min: 0 },
				{ type: 'text', name: 'notes', max: 2000 },
				{ type: 'date', name: 'happenedAt', required: true },
				{ type: 'text', name: 'loggedBy', max: 100 }
			],
			indexes: ['CREATE INDEX idx_care_logs_animal ON careLogs (animal, happenedAt)'],
			listRule: member('animal.household'),
			viewRule: member('animal.household'),
			createRule: editor('animal.household'),
			deleteRule: editor('animal.household')
		});
		create({
			id: FOOD,
			name: 'foodItems',
			fields: [
				relation('household', HOUSEHOLDS, { required: true, cascadeDelete: true }),
				{ type: 'text', name: 'name', required: true, max: 100 },
				{ type: 'text', name: 'unit', max: 30 },
				{ type: 'number', name: 'quantity', min: 0 },
				{ type: 'number', name: 'lowAt', min: 0 }
			],
			listRule: member('household'),
			viewRule: member('household'),
			createRule: editor('household'),
			updateRule: `${editor('household')} && @request.body.household:changed = false`,
			deleteRule: editor('household')
		});
		create({
			id: 'pbc_8000000007',
			name: 'pushSubscriptions',
			fields: [
				relation('user', USERS, { required: true, cascadeDelete: true }),
				{ type: 'text', name: 'endpoint', required: true, max: 1000 },
				{ type: 'json', name: 'keys', maxSize: 2000 },
				{ type: 'text', name: 'timeZone', max: 100 },
				{ type: 'number', name: 'hour', min: 0, max: 23, onlyInt: true }
			],
			indexes: ['CREATE UNIQUE INDEX idx_push_endpoint ON pushSubscriptions (endpoint)'],
			listRule: 'user = @request.auth.id',
			viewRule: 'user = @request.auth.id',
			createRule: "@request.auth.id != '' && user = @request.auth.id",
			updateRule: 'user = @request.auth.id && @request.body.user:changed = false',
			deleteRule: 'user = @request.auth.id'
		});

		addFields('feedings', [
			{ type: 'text', name: 'amount', max: 100 },
			{ type: 'bool', name: 'refused' },
			relation('foodItem', FOOD),
			{ type: 'number', name: 'foodUsed', min: 0 }
		]);
		addFields('tasks', [
			household(),
			relation('habitat', HABITATS),
			relation('assignee', MEMBERSHIPS),
			{ type: 'number', name: 'repeatEvery', min: 0, max: 3650, onlyInt: true },
			{ type: 'bool', name: 'rotate' },
			{ type: 'text', name: 'nextTask', max: 15 }
		]);
		addFields('careShares', [household()]);

		// --- Backfill: everyone starts with a household of one ------------------------------
		for (const user of app.findRecordsByFilter('users', "id != ''", 'created', 0, 0)) {
			const name = user.getString('name').trim().slice(0, 80);
			const home = new Record(app.findCollectionByNameOrId(HOUSEHOLDS));
			home.set('name', name ? `${name}'s household` : 'My household');
			home.set('tempUnit', 'F');
			app.save(home);

			const membership = new Record(app.findCollectionByNameOrId(MEMBERSHIPS));
			membership.set('household', home.id);
			membership.set('user', user.id);
			membership.set('role', 'owner');
			membership.set('name', name);
			app.save(membership);
		}
		for (const table of ['animals', 'habitats', 'tasks', 'careShares']) {
			app
				.db()
				.newQuery(
					`UPDATE ${table} SET household = COALESCE((SELECT household FROM memberships WHERE memberships.user = ${table}.owner), '')`
				)
				.execute();
		}
		app
			.db()
			.newQuery(
				`UPDATE animals SET lastFood = COALESCE((SELECT food FROM feedings WHERE feedings.animal = animals.id ORDER BY fed DESC LIMIT 1), '')`
			)
			.execute();

		// --- Rules -------------------------------------------------------------------------
		const setRules = (name, rules) => {
			const collection = app.findCollectionByNameOrId(name);
			for (const key of Object.keys(rules)) collection[key] = rules[key];
			app.save(collection);
		};
		const sameHousehold = (field) => `(${field} = '' || ${field}.household = household)`;
		// Update rules see the record as it was, so new links have to be checked in the request body.
		const newLink = (field) =>
			`(@request.body.${field}:isset = false || @request.body.${field} = '' || @request.body.${field}.household = household)`;
		const fixed = '@request.body.household:changed = false && @request.body.owner:changed = false';
		const creator = "@request.auth.id != '' && owner = @request.auth.id";

		setRules('habitats', {
			listRule: member('household'),
			viewRule: member('household'),
			createRule: `${creator} && ${editor('household')}`,
			updateRule: `${editor('household')} && ${fixed}`,
			deleteRule: editor('household')
		});
		setRules('animals', {
			listRule: member('household'),
			viewRule: member('household'),
			createRule: `${creator} && ${editor('household')} && ${sameHousehold('habitat')}`,
			updateRule: `${editor('household')} && ${fixed} && ${newLink('habitat')}`,
			deleteRule: editor('household')
		});
		setRules('feedings', {
			listRule: member('animal.household'),
			viewRule: member('animal.household'),
			createRule: `${member('animal.household')} && (foodItem = '' || foodItem.household = animal.household)`,
			// Feedings are deleted and logged again, never edited, so stock counts stay right.
			updateRule: null,
			deleteRule: editor('animal.household')
		});
		const links = ['animal', 'habitat', 'assignee'];
		setRules('tasks', {
			listRule: member('household'),
			viewRule: member('household'),
			createRule: `${creator} && ${editor('household')} && ${links.map(sameHousehold).join(' && ')}`,
			updateRule: `${editor('household')} && ${fixed} && ${links.map(newLink).join(' && ')}`,
			deleteRule: editor('household')
		});
		setRules('careShares', {
			listRule: editor('household'),
			viewRule: editor('household'),
			createRule: null,
			updateRule: `${editor('household')} && ${fixed} && @request.body.tokenHash:changed = false && @request.body.sharedAnimals:changed = false && @request.body.expiresAt:changed = false && @request.body.permission:changed = false`,
			deleteRule: editor('household')
		});
		// This was "", which let anyone list every user without signing in.
		setRules('users', { listRule: 'id = @request.auth.id' });
	},
	(app) => {
		const own = 'owner = @request.auth.id';
		const signedIn = "@request.auth.id != ''";
		const restore = (name, fields, rules) => {
			const collection = app.findCollectionByNameOrId(name);
			for (const key of Object.keys(rules)) collection[key] = rules[key];
			for (const field of fields) collection.fields.removeByName(field);
			app.save(collection);
		};
		const fixed = '@request.body.owner:changed = false';
		const ownHabitat = "(habitat = '' || habitat.owner = @request.auth.id)";
		const ownAnimal = "(animal = '' || animal.owner = @request.auth.id)";

		restore('careShares', ['household'], {
			listRule: own,
			viewRule: own,
			createRule: `${signedIn} && ${own} && sharedAnimals:length > 0`,
			updateRule: `${own} && ${fixed} && @request.body.tokenHash:changed = false && @request.body.sharedAnimals:changed = false && @request.body.expiresAt:changed = false && @request.body.permission:changed = false`,
			deleteRule: own
		});
		restore('tasks', ['household', 'habitat', 'assignee', 'repeatEvery', 'rotate', 'nextTask'], {
			listRule: own,
			viewRule: own,
			createRule: `${signedIn} && ${own} && ${ownAnimal}`,
			updateRule: `${own} && ${fixed} && ${ownAnimal}`,
			deleteRule: own
		});
		const ownFeeding = 'animal.owner = @request.auth.id';
		restore('feedings', ['amount', 'refused', 'foodItem', 'foodUsed'], {
			listRule: ownFeeding,
			viewRule: ownFeeding,
			createRule: `${signedIn} && ${ownFeeding}`,
			updateRule: ownFeeding,
			deleteRule: ownFeeding
		});
		restore('animals', ['household', 'feedEvery', 'lastFood'], {
			listRule: own,
			viewRule: own,
			createRule: `${signedIn} && ${own} && ${ownHabitat}`,
			updateRule: `${own} && ${fixed} && ${ownHabitat}`,
			deleteRule: own
		});
		restore('habitats', ['household', 'kind', 'size', 'targets', 'photo'], {
			listRule: own,
			viewRule: own,
			createRule: `${signedIn} && ${own}`,
			updateRule: `${own} && ${fixed}`,
			deleteRule: own
		});
		restore('users', [], { listRule: '' });

		// Rules that mention memberships have to go before memberships can.
		for (const name of [
			'households',
			'householdInvites',
			'readings',
			'careLogs',
			'foodItems',
			'memberships'
		]) {
			restore(name, [], {
				listRule: null,
				viewRule: null,
				createRule: null,
				updateRule: null,
				deleteRule: null
			});
		}
		for (const name of [
			'pushSubscriptions',
			'foodItems',
			'careLogs',
			'readings',
			'householdInvites',
			'memberships',
			'households'
		]) {
			app.delete(app.findCollectionByNameOrId(name));
		}
	}
);
