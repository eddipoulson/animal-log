/// <reference path="../pb_data/types.d.ts" />
// Animals and tanks each household member doesn't want daily reminders about.
migrate(
	(app) => {
		const memberships = app.findCollectionByNameOrId('memberships');
		for (const [name, target] of [
			['mutedAnimals', 'animals'],
			['mutedHabitats', 'habitats']
		]) {
			memberships.fields.add(
				new Field({
					type: 'relation',
					name,
					collectionId: app.findCollectionByNameOrId(target).id,
					maxSelect: 1000,
					cascadeDelete: false,
					required: false
				})
			);
		}
		app.save(memberships);
	},
	(app) => {
		const memberships = app.findCollectionByNameOrId('memberships');
		for (const name of ['mutedAnimals', 'mutedHabitats']) memberships.fields.removeByName(name);
		app.save(memberships);
	}
);
