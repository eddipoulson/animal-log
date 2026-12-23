/// <reference path="../pb_data/types.d.ts" />
// Tank measurements in cm (0 when unknown), and a way to say an animal isn't full size yet.
migrate(
	(app) => {
		const habitats = app.findCollectionByNameOrId('habitats');
		for (const name of ['length', 'width', 'height']) {
			habitats.fields.add(new Field({ type: 'number', name, min: 0, max: 2000 }));
		}
		app.save(habitats);

		const animals = app.findCollectionByNameOrId('animals');
		animals.fields.add(new Field({ type: 'bool', name: 'juvenile' }));
		app.save(animals);
	},
	(app) => {
		const habitats = app.findCollectionByNameOrId('habitats');
		for (const name of ['length', 'width', 'height']) habitats.fields.removeByName(name);
		app.save(habitats);

		const animals = app.findCollectionByNameOrId('animals');
		animals.fields.removeByName('juvenile');
		app.save(animals);
	}
);
