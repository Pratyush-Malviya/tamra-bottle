// The three products that used to live in src/content.ts. Kept here so a fresh
// database starts with the same catalogue the site shipped with.

export type SeedProduct = {
  id: string
  slug: string
  name: string
  family: 'flask' | 'pocket' | 'carafe'
  capacityMl: number
  price: number
  note: string
  summary: string
  story: string
  highlights: string[]
  specs: { label: string; value: string }[]
  silhouette: [number, number][]
  neckRadius: number
  cap: 'threaded' | 'cork'
  finishes: ('polished' | 'brushed' | 'aged')[]
  sortOrder: number
}

export const SEED_PRODUCTS: SeedProduct[] = [
  {
    id: 'flask-750',
    slug: 'flask-750',
    name: 'The Flask',
    family: 'flask',
    capacityMl: 750,
    price: 68,
    note: 'The original. Straight walls, rolled lip, threaded cap.',
    summary: 'The original shape: straight walls, a rolled lip and a threaded copper cap.',
    story:
      'The first bottle we made, and still the one we make most. Straight walls keep it easy to hold and easy to clean. The neck is wide enough for a bottle brush, so the inside comes back to bright metal after a rinse.',
    highlights: [
      'Holds a full day of water at 750 ml',
      'Fits a car cup holder and most bike cages',
      'Threaded copper cap with one gasket',
    ],
    specs: [
      { label: 'Capacity', value: '750 ml' },
      { label: 'Height', value: '19 cm' },
      { label: 'Weight, empty', value: '380 g' },
      { label: 'Mouth', value: '42 mm' },
      { label: 'Cap', value: 'Threaded copper' },
    ],
    silhouette: [
      [0.002, 0],
      [0.28, 0],
      [0.395, 0.014],
      [0.432, 0.075],
      [0.435, 0.17],
      [0.435, 0.94],
      [0.422, 1.09],
      [0.365, 1.22],
      [0.278, 1.325],
      [0.202, 1.4],
      [0.176, 1.455],
      [0.176, 1.55],
      [0.198, 1.565],
    ],
    neckRadius: 0.176,
    cap: 'threaded',
    finishes: ['polished', 'brushed', 'aged'],
    sortOrder: 0,
  },
  {
    id: 'pocket-500',
    slug: 'pocket-500',
    name: 'The Pocket',
    family: 'pocket',
    capacityMl: 500,
    price: 52,
    note: 'Shorter and slimmer, with a soft shoulder and a cork seal.',
    summary: 'Shorter and slimmer, with a soft shoulder and a cork seal.',
    story:
      'Made for a bag rather than a desk. The soft shoulder sits in the hand and the cork seal pushes in with a thumb, so there is no thread to cross in a hurry. It holds half a litre and weighs 300 g empty.',
    highlights: [
      'Half a litre, 300 g empty',
      'Cork seal, no thread to cross',
      'Slim enough for a coat pocket',
    ],
    specs: [
      { label: 'Capacity', value: '500 ml' },
      { label: 'Height', value: '14.6 cm' },
      { label: 'Weight, empty', value: '300 g' },
      { label: 'Mouth', value: '38 mm' },
      { label: 'Cap', value: 'Cork seal' },
    ],
    silhouette: [
      [0.002, 0],
      [0.22, 0],
      [0.3, 0.012],
      [0.335, 0.07],
      [0.338, 0.16],
      [0.338, 0.72],
      [0.322, 0.86],
      [0.272, 0.97],
      [0.212, 1.045],
      [0.168, 1.1],
      [0.152, 1.15],
      [0.152, 1.22],
      [0.172, 1.235],
    ],
    neckRadius: 0.152,
    cap: 'cork',
    finishes: ['polished', 'brushed', 'aged'],
    sortOrder: 1,
  },
  {
    id: 'carafe-1000',
    slug: 'carafe-1000',
    name: 'The Carafe',
    family: 'carafe',
    capacityMl: 1000,
    price: 86,
    note: 'A litre at the table, with a tall neck that pours clean.',
    summary: 'A litre at the table, with a tall neck that pours clean.',
    story:
      'Built for a table, not a bag. A litre of water, a wide base that will not tip and a tall neck that starts a stream on its own. It is the bottle most people keep filled on the counter.',
    highlights: [
      'A full litre, 470 g empty',
      'Wide base, hard to knock over',
      'Tall neck for a clean pour',
    ],
    specs: [
      { label: 'Capacity', value: '1 L' },
      { label: 'Height', value: '22.5 cm' },
      { label: 'Weight, empty', value: '470 g' },
      { label: 'Mouth', value: '46 mm' },
      { label: 'Cap', value: 'Threaded copper' },
    ],
    silhouette: [
      [0.002, 0],
      [0.31, 0],
      [0.44, 0.016],
      [0.478, 0.085],
      [0.48, 0.2],
      [0.48, 0.98],
      [0.466, 1.12],
      [0.4, 1.27],
      [0.3, 1.42],
      [0.222, 1.56],
      [0.194, 1.66],
      [0.194, 1.76],
      [0.216, 1.776],
    ],
    neckRadius: 0.194,
    cap: 'threaded',
    finishes: ['polished', 'brushed', 'aged'],
    sortOrder: 2,
  },
]
