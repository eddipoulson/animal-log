// Minimum adult enclosure sizes, each taken from the linked page. Keepers disagree about these,
// so where good sources differ this uses the roomier figure, and the app only ever warns.
//
// size:    [length, width, height] in inches. Floor area is compared, so other shapes count too.
// tall:    height matters as much as floor area (climbers and tall fish).
// gallons: used instead of `size` when the source only gives a volume.
// upTo:    how many animals the minimum covers. `each` is the gallons to add for every one more.
// saltwater: a marine fish. Other fish aren't checked in saltwater tanks.
// Leave upTo/each out when the source doesn't say; the count is then ignored.
const REPTIFILES = 'https://reptifiles.com/';
const SERIOUSLY_FISH = 'https://www.seriouslyfish.com/species/';
const reptile = (path) => ({ source: 'ReptiFiles', url: REPTIFILES + path });
const fish = (path) => ({ source: 'Seriously Fish', url: `${SERIOUSLY_FISH}${path}/`, fish: true });

export const SPECIES = [
	{
		name: 'Crested gecko',
		size: [18, 18, 36],
		tall: true,
		...reptile('crested-gecko/care-guide/crested-gecko-terrarium-size-cohabitation')
	},
	{
		name: 'Gargoyle gecko',
		size: [18, 18, 36],
		tall: true,
		...reptile('gargoyle-gecko/care-guide/gargoyle-gecko-terrarium-size')
	},
	{
		name: 'Leopard gecko',
		size: [36, 18, 18],
		...reptile('leopard-gecko/care-guide/leopard-gecko-enclosure-size')
	},
	{
		name: 'African fat-tailed gecko',
		aliases: ['fat tailed gecko'],
		size: [36, 18, 18],
		...reptile('african-fat-tailed-gecko')
	},
	{ name: 'Green anole', size: [24, 24, 24], tall: true, ...reptile('green-anole') },
	{ name: 'Veiled chameleon', size: [24, 24, 48], tall: true, ...reptile('veiled-chameleon') },
	{ name: 'Panther chameleon', size: [24, 24, 48], tall: true, ...reptile('panther-chameleon') },
	{
		name: 'Bearded dragon',
		size: [72, 24, 24],
		...reptile('bearded-dragon/care-guide/bearded-dragon-enclosure-size')
	},
	{
		name: 'Blue-tongued skink',
		aliases: ['blue tongue skink'],
		size: [72, 24, 18],
		...reptile('blue-tongue-skink/care-guide/blue-tongue-skink-enclosure-size')
	},
	{
		name: 'Ball python',
		aliases: ['royal python'],
		size: [48, 24, 24],
		...reptile('ball-python/care-guide/ball-python-terrarium-size')
	},
	{
		name: 'Corn snake',
		size: [48, 24, 24],
		...reptile('corn-snake/care-guide/corn-snake-terrarium-size')
	},
	{ name: 'Kingsnake', aliases: ['king snake'], size: [48, 24, 24], ...reptile('kingsnake') },
	{
		// The figure for adult females; males can do with 30 × 13 × 13.
		name: 'Western hognose',
		aliases: ['hognose snake'],
		size: [36, 18, 16],
		...reptile('hognose-snake/care-guide/hognose-snake-terrarium-size')
	},
	{
		name: 'Red-eared slider',
		gallons: 100,
		...reptile('red-eared-slider/care-guide/red-eared-slider-tank-size')
	},
	{ name: 'Russian tortoise', size: [84, 42, 24], ...reptile('russian-tortoise') },

	{
		// 10 more per extra axolotl is the rule of thumb on caudata.org.
		name: 'Axolotl',
		gallons: 30,
		upTo: 1,
		each: 10,
		source: 'Chewy',
		url: 'https://www.chewy.com/education/reptile/general-care/axolotl-care-sheet'
	},
	{
		// 5 more per extra frog is from Reptiles Magazine.
		name: 'Red-eyed tree frog',
		size: [18, 18, 24],
		tall: true,
		upTo: 2,
		each: 5,
		source: 'Dubia Roaches',
		url: 'https://dubiaroaches.com/blogs/amphibian-care/red-eyed-tree-frog-care-sheet'
	},
	{
		// 4 more per extra frog follows from Reptiles Magazine's 24 × 18 × 24 for a group of five.
		name: 'Amazon milk frog',
		aliases: ['milk frog'],
		size: [18, 18, 24],
		tall: true,
		upTo: 2,
		each: 4,
		source: 'Dubia Roaches',
		url: 'https://dubiaroaches.com/blogs/amphibian-care/amazon-milk-frog-care-sheet'
	},
	{
		name: 'White\'s tree frog',
		aliases: ['whites tree frog', 'dumpy tree frog'],
		gallons: 30,
		source: 'PetSmart',
		url: 'https://www.petsmart.com/learning-center/reptile-care/whites-tree-frog'
	},
	{
		name: 'Dart frog',
		gallons: 10,
		upTo: 1,
		each: 10,
		source: 'Dubia Roaches',
		url: 'https://dubiaroaches.com/blogs/amphibian-care/poison-dart-frog-care-sheet'
	},
	{
		// 4 more per extra toad is from Chewy's care sheet.
		name: 'Fire-bellied toad',
		aliases: ['fire belly toad', 'firebelly toad'],
		gallons: 10,
		upTo: 4,
		each: 4,
		source: 'Reptiles Magazine',
		url: 'https://reptilesmagazine.com/choosing-the-right-terrarium-for-your-oriental-fire-bellied-toad/'
	},
	{
		name: 'African dwarf frog',
		gallons: 5,
		source: 'PetSmart',
		url: 'https://www.petsmart.com/learning-center/fish-care/African-dwarf-frog-care-guide'
	},

	// Seriously Fish gives a tank footprint for a suitable group, not a size per fish.
	{ name: 'Betta', size: [17.7, 11.8, 12], ...fish('betta-splendens') },
	{ name: 'Guppy', aliases: ['guppies'], size: [17.7, 11.8, 12], ...fish('poecilia-reticulata') },
	{ name: 'Neon tetra', size: [23.6, 11.8, 12], ...fish('paracheirodon-innesi') },
	{ name: 'Platy', aliases: ['platies'], size: [23.6, 11.8, 12], ...fish('xiphophorus-maculatus') },
	{ name: 'Zebra danio', size: [35.4, 11.8, 12], ...fish('danio-rerio') },
	{
		name: 'Bronze corydoras',
		aliases: ['bronze cory'],
		size: [31.5, 11.8, 12],
		...fish('corydoras-aeneus')
	},
	{ name: 'Angelfish', size: [39.4, 15.7, 19.7], tall: true, ...fish('pterophyllum-scalare') },
	{
		name: 'Goldfish',
		gallons: 20,
		fish: true,
		source: 'Chewy',
		url: 'https://www.chewy.com/education/fish/general/fish-tank-size'
	},
	{
		name: 'Clownfish',
		aliases: ['clown fish', 'anemonefish'],
		gallons: 29,
		fish: true,
		saltwater: true,
		source: 'PetMD',
		url: 'https://www.petmd.com/fish/clownfish-care-sheet'
	}
];

export const SPECIES_NAMES = SPECIES.map(({ name }) => name).sort((a, b) => a.localeCompare(b));

const CM_PER_INCH = 2.54;
const CUBIC_INCHES_PER_GALLON = 231;
const LITRES_PER_GALLON = 3.785;
// Tanks are sold by rounded sizes: a "20 gallon long" really holds 18.7.
const SIZE_SLACK = 0.95;
const VOLUME_SLACK = 0.9;
// A tank's advertised volume is well under its outside measurements (a 36 × 18 × 18 is sold as
// 40–50 gallons), so be more lenient when the volume is all we know.
const VOLUME_ONLY_SLACK = 0.75;

const normalize = (text) =>
	text
		.toLowerCase()
		.replace(/['’]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();

const MATCHERS = SPECIES.map((species) => ({
	species,
	pattern: new RegExp(
		`\\b(${[species.name, ...(species.aliases ?? [])].map(normalize).join('|')})s?\\b`
	)
}));

/** Finds the species in free text like "Leopard Gecko (juvenile)", or null if it isn't listed. */
export function findSpecies(description) {
	const text = normalize(description ?? '');
	return MATCHERS.find(({ pattern }) => pattern.test(text))?.species ?? null;
}

const inchesOf = (tank) =>
	tank.length && tank.width && tank.height
		? [tank.length, tank.width, tank.height].map((cm) => cm / CM_PER_INCH)
		: null;

const volumeOf = ([length, width, height]) => (length * width * height) / CUBIC_INCHES_PER_GALLON;

/** The tank's volume from its measurements, or from text like "20 gallons" or "75 L". */
export function tankGallons(tank) {
	const inches = inchesOf(tank);
	if (inches) return volumeOf(inches);
	const match = /(\d+(?:\.\d+)?)[\s-]*(gal|g\b|l\b|lit)/i.exec(tank.size ?? '');
	if (!match) return null;
	return Number(match[1]) / (match[2].toLowerCase().startsWith('l') ? LITRES_PER_GALLON : 1);
}

export const usesMetric = (tempUnit) => tempUnit === 'C';

const formatVolume = (gallons, metric) =>
	metric ? `${Math.round(gallons * LITRES_PER_GALLON)} L` : `${Math.round(gallons)} gal`;

const formatInches = (inches, metric) =>
	`${inches
		.map((value) => (metric ? Math.round(value * CM_PER_INCH) : Number(value.toFixed(1))))
		.join(' × ')} ${metric ? 'cm' : 'in'}`;

/** "36 × 18 × 18 in · about 50 gal", or whatever was typed when there are no measurements. */
export function describeTankSize(tank, metric) {
	const inches = inchesOf(tank);
	if (!inches) return tank.size ?? '';
	return `${formatInches(inches, metric)} · about ${formatVolume(volumeOf(inches), metric)}`;
}

/**
 * Compares a tank with the needs of the animals in it. Says nothing about species that aren't
 * listed, animals marked as still growing, or tanks without a size.
 */
export function tankWarnings(tank, animals, metric) {
	const inches = inchesOf(tank);
	const gallons = tankGallons(tank);
	if (!gallons) return [];

	const counts = new Map();
	for (const animal of animals) {
		const species = animal.juvenile ? null : findSpecies(animal.description);
		if (!species) continue;
		// Saltwater angelfish, for one, are entirely different fish.
		if (species.fish && !species.saltwater && tank.kind === 'saltwater') continue;
		counts.set(species, (counts.get(species) ?? 0) + (animal.quantity || 1));
	}

	const warnings = [];
	for (const [species, count] of counts) {
		const { size, tall, each = 0, upTo = 1 } = species;
		const extra = each ? Math.max(0, count - upTo) * each : 0;
		const needed = (size ? volumeOf(size) : species.gallons) + extra;

		let problem = '';
		if (inches && size) {
			const floor = inches[0] * inches[1];
			if (floor < size[0] * size[1] * SIZE_SLACK) problem = 'small';
			else if (tall && inches[2] < size[2] * SIZE_SLACK) problem = 'short';
			else if (extra && gallons < needed * VOLUME_SLACK) problem = 'small';
		} else if (gallons < needed * (size ? VOLUME_ONLY_SLACK : VOLUME_SLACK)) {
			problem = 'small';
		}
		if (!problem) continue;

		warnings.push({
			species: species.name,
			problem,
			count: extra ? count : 0,
			minimum: size && !extra ? formatInches(size, metric) : formatVolume(needed, metric),
			actual: inches ? describeTankSize(tank, metric) : formatVolume(gallons, metric),
			source: species.source,
			url: species.url
		});
	}
	return warnings;
}
