// All copy and data for the Tamra copper bottle storefront.
// Sections read from here; layout components hold no strings of their own.

export type Finish = 'polished' | 'brushed' | 'aged'

export const brand = {
  name: 'Tamra',
  full: 'Tamra Copper Works',
  tagline: 'Hand-spun copper, made to outlive us',
}

export const nav = {
  links: [
    { label: 'The bottle', href: '#bottle' },
    { label: 'Why copper', href: '#why' },
    { label: 'Craft', href: '#craft' },
    { label: 'Buy', href: '#buy' },
  ],
  price: { label: 'Buy — $68', href: '#buy' },
}

export const finishes: { id: Finish; label: string; swatch: string; note: string }[] = [
  {
    id: 'polished',
    label: 'Polished',
    swatch: 'linear-gradient(135deg,#f6cba3 0%,#cf8452 45%,#8b4c29 100%)',
    note: 'Mirror-bright, warm as a new coin',
  },
  {
    id: 'brushed',
    label: 'Brushed',
    swatch: 'linear-gradient(135deg,#d9a67d 0%,#b1733f 55%,#7a4a29 100%)',
    note: 'A satin finish that hides fingerprints',
  },
  {
    id: 'aged',
    label: 'Aged',
    swatch: 'linear-gradient(135deg,#a97a54 0%,#7c5136 52%,#4a2e1e 100%)',
    note: 'Two years of patina, set by hand',
  },
]

export const parts = {
  eyebrow: 'One bottle, two parts.',
  title: 'One bottle, two parts.',
  description: 'A vessel that disappears into the hand. A cap that quietly seals it. Both built to be used, not displayed.',
  items: [
    { label: 'The vessel', note: 'Hand-spun copper, unlined inside and out.' },
    { label: 'The cap', note: 'Threaded copper, one food-grade gasket.' },
    { label: 'The mouth', note: '42 mm opening, rolled lip.' },
  ],
}

export const hero = {
  eyebrow: 'Hand-spun in Jaipur · 750 ml',
  title: ['Water tastes', 'alive in copper.'],
  highlight: 'alive',
  description:
    'One piece of 99.7% pure copper, spun and polished by hand. No lining, no plastic, nothing between the water and the metal. Your grip dulls the shine and leaves a patina that is yours alone.',
  primary: { label: 'Buy — $68', href: '#buy' },
  secondary: { label: 'See the craft', href: '#craft' },
  footnote: 'Free shipping · 30-day returns · Lifetime re-polish',
  dragHint: 'Drag to turn',
}

export const specs = [
  { value: '750 ml', label: 'Capacity' },
  { value: '99.7%', label: 'Copper purity' },
  { value: '380 g', label: 'Weight, empty' },
  { value: 'Lifetime', label: 'Re-polish service' },
]

export const why = {
  eyebrow: 'Why copper',
  title: 'Three honest reasons',
  description: 'No wellness claims, no vacuum seals. Just what the metal actually does.',
  items: [
    {
      icon: 'droplet' as const,
      title: 'Unlined, inside and out',
      description:
        'Most copper bottles are lacquered on the inside so the metal never touches water. Ours are not. Copper and water, and nothing else.',
    },
    {
      icon: 'temperature' as const,
      title: 'Cool to the touch',
      description:
        'Solid copper pulls heat out of a drink quickly. A chilled bottle stays cold for about an hour, and feels cold in your hand for far longer.',
    },
    {
      icon: 'patina' as const,
      title: 'It changes with you',
      description:
        'The shine gives way to bronze, then to umber, faster where you hold it. After a year, no two bottles look alike.',
    },
  ],
}

export const craft = {
  eyebrow: 'The craft',
  title: 'One disc of metal, ninety minutes of work',
  description:
    'Every bottle is made in a two-person workshop in Jaipur, on a lathe that has been in the same family since 1962. We make four hundred a month and do not plan to make more.',
  steps: [
    {
      n: '01',
      title: 'A disc, spun at heat',
      description:
        'A 1.2 mm copper disc is spun against a wooden form while hot, so the walls thin evenly to 0.8 mm without a single seam.',
    },
    {
      n: '02',
      title: 'One seamless piece',
      description:
        'The shoulder and neck are formed from the same metal as the base. There is no joint to fail and no lining to peel.',
    },
    {
      n: '03',
      title: 'Ninety minutes of polishing',
      description:
        'Three grits, then rouge on a felt wheel. Each bottle is stamped and signed under the base before it is packed.',
    },
  ],
}

export const patina = {
  eyebrow: 'Patina',
  title: 'What happens to it',
  description: 'Copper oxidises. That is not a flaw; it is the point. Here is the arc most bottles follow.',
  stages: [
    {
      when: 'Week one',
      swatch: 'linear-gradient(135deg,#f7cfa6,#d08a58 60%,#a45f34)',
      title: 'Bright and warm',
      description: 'Rose-gold in daylight. A lemon-and-salt rub brings the shine straight back.',
    },
    {
      when: 'Six months',
      swatch: 'linear-gradient(135deg,#c99268,#95603c 60%,#6c422a)',
      title: 'Bronze at the edges',
      description: 'Colour deepens first where your hand rests and around the neck.',
    },
    {
      when: 'Two years',
      swatch: 'linear-gradient(135deg,#9a6b48,#6b452e 60%,#43291b)',
      title: 'Deep umber',
      description: 'A soft, uneven sheen. Some people send theirs back for a re-polish. Most do not.',
    },
  ],
}

export const openView = {
  eyebrow: 'The opening',
  title: 'Wide mouth, rolled lip',
  description:
    'A 42 mm opening is wide enough for a bottle brush, a hand and a proper look inside. The lip is turned over on the lathe rather than cut, so it stays smooth against the mouth.',
  points: [
    {
      title: 'Rolled by hand',
      description:
        'The lip is formed from the same metal as the wall, not welded on. It survives a drop onto stone that would dent a thin stainless bottle.',
    },
    {
      title: 'Threaded copper cap',
      description:
        'Machined in the same workshop. One food-grade gasket, replaced free once a year, and nothing else between the cap and the water.',
    },
    {
      title: 'You can see the bottom',
      description:
        'No lining means no hidden surface. Rinse with lemon and salt, and the inside comes back to bright metal.',
    },
  ],
}

export const pour = {
  eyebrow: 'The pour',
  title: 'It pours like a jug, not a bottle',
  description:
    'The neck is 42 mm, so air gets in as fast as water gets out. Tip it and the stream starts on its own — no tipping, no glug, no cap rolling under the table.',
  points: [
    {
      title: 'A clean break',
      description:
        'The rolled lip cuts the stream instead of letting it run down the shoulder and over the engraving.',
    },
    {
      title: 'Light when it matters',
      description:
        '380 g empty, about 1.1 kg full. One hand holds it at a pour without the wrist doing the work.',
    },
  ],
  caption: 'Tipped past horizontal, cap off, water at 0.7 litres. Rendered live, same model as the bottle above.',
}

export const sequence = {
  eyebrow: 'The sequence',
  title: 'One bottle, one hundred and twenty frames',
  description:
    'No video, no sprite sheet: the same bottle is re-rendered on every frame as you scroll, from sealed to pouring. Stop anywhere and it holds that frame.',
  hint: 'Scroll to advance one frame at a time',
  frames: 120,
  steps: [
    {
      at: 0,
      label: 'Sealed',
      description: 'Cap threaded on, the wordmark turning slowly into the light.',
    },
    {
      at: 20,
      label: 'Unseal',
      description: 'The cap unscrews, lifts off the neck and is set down on the shelf.',
    },
    {
      at: 40,
      label: 'Tilt',
      description: 'The bottle rolls past horizontal and the cup is set under the mouth.',
    },
    {
      at: 56,
      label: 'Pour',
      description: 'The stream leaves the rolled lip and breaks on the water.',
    },
    {
      at: 86,
      label: 'Settle',
      description: 'The cup fills to the rim while the camera swings around the pour.',
    },
  ],
}

export const buy = {
  eyebrow: 'Buy',
  title: 'One bottle, three finishes',
  description: 'Pick a finish and we will pack it in a cotton sleeve with a care card.',
  price: 68,
  currency: '$',
  includes: [
    '750 ml hand-spun copper bottle',
    'Cotton travel sleeve',
    'Care and patina card',
    'Lifetime re-polish, you pay postage',
  ],
  cta: 'Add to bag',
  added: 'Added to your bag — this is a demo storefront, so no checkout follows.',
  note: 'Ships in 3–5 days from Jaipur',
}

export const footer = {
  blurb: 'Hand-spun copper drinkware from a two-person workshop in Jaipur.',
  columns: [
    { title: 'Shop', links: ['The bottle', 'Finishes', 'Gift cards', 'Shipping'] },
    { title: 'Workshop', links: ['Our story', 'The process', 'Repairs', 'Contact'] },
  ],
  legal: `© ${new Date().getFullYear()} Tamra Copper Works. A demo storefront.`,
}

export const launchList = {
  title: 'The next batch',
  description: 'Eight bottles leave the workshop each month. Leave an address and we will write when yours is ready.',
  placeholder: 'you@example.com',
  label: 'Email address',
  cta: 'Join the list',
  saving: 'Adding…',
  invalid: 'Enter a valid email address.',
  empty: 'No one on the list yet — be the first.',
  error: 'The launch list is unreachable right now.',
  done: 'You are on the list.',
  already: 'You were already on the list.',
  waiting: (n: number) => `${n} ${n === 1 ? 'person' : 'people'} waiting`,
  latest: (label: string) => `newest pick: ${label}`,
}
