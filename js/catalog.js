// Static lists from the design: jobs you can log, their detail fields, payment types, stations.

// [id, label, field set, suggested interval, unit]
export const JOBS = [
  ['Engine', [['oil', 'Oil change', 'oil', 10000, 'km'], ['oilf', 'Oil filter', 'part', 10000, 'km'], ['airf', 'Air filter', 'part', 20000, 'km'], ['fuelf', 'Fuel filter', 'part', 30000, 'km'], ['cabf', 'Cabin filter', 'part', 15000, 'km'], ['belt', 'Timing belt kit', 'part', 0, 'km'], ['dbelt', 'Drive belt', 'part', 0, 'km'], ['glow', 'Glow plugs', 'qty', 0, 'km'], ['cool', 'Coolant', 'fluid', 24, 'months']]],
  ['Brakes', [['pads', 'Brake pads', 'axle', 30000, 'km'], ['discs', 'Brake discs', 'axle', 60000, 'km'], ['bfl', 'Brake fluid', 'fluid', 24, 'months']]],
  ['Tires and wheels', [['tires', 'New tires', 'tires', 0, 'km'], ['rot', 'Tire rotation', 'labor', 10000, 'km'], ['align', 'Wheel alignment', 'labor', 12, 'months'], ['bal', 'Wheel balancing', 'labor', 0, 'km'], ['punct', 'Puncture repair', 'labor', 0, 'km']]],
  ['Electrical', [['batt', 'Battery', 'battery', 48, 'months'], ['bulb', 'Bulbs', 'qty', 0, 'km'], ['wipe', 'Wiper blades', 'part', 12, 'months']]],
  ['Other', [['ac', 'A/C service', 'labor', 24, 'months'], ['susp', 'Shock absorbers', 'axle', 0, 'km'], ['diag', 'Diagnostics', 'labor', 0, 'km'], ['repair', 'Other repair', 'repair', 0, 'km']]],
];

export const JOB = {};
JOBS.forEach((g) => g[1].forEach((j) => (JOB[j[0]] = { id: j[0], n: j[1], t: j[2], every: j[3], unit: j[4] })));

export const REPAIR_JOBS = ['repair', 'punct', 'diag'];

// [key, label, placeholder, input type, inputmode, grid span]
export const JOB_FIELDS = {
  oil: [['spec', 'Oil', 'e.g. 5W-30, brand', 'text', 'text', 'span 2'], ['qty', 'Litres', '4.5', 'text', 'decimal', 'span 1'], ['price', 'Price (MAD)', '0', 'text', 'decimal', 'span 1']],
  part: [['brand', 'Brand', 'Optional', 'text', 'text', 'span 1'], ['price', 'Price (MAD)', '0', 'text', 'decimal', 'span 1']],
  qty: [['brand', 'Brand', 'Optional', 'text', 'text', 'span 2'], ['qty', 'How many', '4', 'text', 'numeric', 'span 1'], ['price', 'Price (MAD)', '0', 'text', 'decimal', 'span 1']],
  tires: [['brand', 'Brand', 'Optional', 'text', 'text', 'span 2'], ['size', 'Size', '205/60 R16', 'text', 'text', 'span 1'], ['qty', 'How many', '4', 'text', 'numeric', 'span 1'], ['price', 'Price (MAD)', '0', 'text', 'decimal', 'span 2']],
  labor: [['price', 'Price (MAD)', '0', 'text', 'decimal', 'span 2']],
  battery: [['brand', 'Brand', 'Optional', 'text', 'text', 'span 1'], ['spec', 'Capacity', 'e.g. 70 Ah', 'text', 'text', 'span 1'], ['price', 'Price (MAD)', '0', 'text', 'decimal', 'span 1'], ['warranty', 'Warranty until', '', 'date', 'none', 'span 1']],
  repair: [['what', 'What was fixed', 'e.g. EGR valve', 'text', 'text', 'span 2'], ['price', 'Price (MAD)', '0', 'text', 'decimal', 'span 2']],
};
JOB_FIELDS.fluid = JOB_FIELDS.part;
JOB_FIELDS.axle = JOB_FIELDS.part;

export const PAY_TYPES = [
  ['ins', 'Insurance', 'Yearly policy'],
  ['vig', 'Vignette', 'Yearly tax'],
  ['vt', 'Visite technique', 'Yearly check'],
  ['other', 'Other', 'Fee or fine'],
];

export const PAY_FIELDS = {
  ins: [['who', 'Insurer', 'Company name', 'text', 'text', 'span 2'], ['amt', 'Amount (MAD)', '0', 'text', 'decimal', 'span 1'], ['paid', 'Paid on', '', 'date', 'none', 'span 1'], ['until', 'Covered until', '', 'date', 'none', 'span 2']],
  vig: [['amt', 'Amount (MAD)', '0', 'text', 'decimal', 'span 1'], ['paid', 'Paid on', '', 'date', 'none', 'span 1']],
  vt: [['amt', 'Amount (MAD)', '0', 'text', 'decimal', 'span 1'], ['paid', 'Done on', '', 'date', 'none', 'span 1'], ['until', 'Next one by', '', 'date', 'none', 'span 2']],
  other: [['what', 'What for', 'e.g. Parking fine', 'text', 'text', 'span 2'], ['amt', 'Amount (MAD)', '0', 'text', 'decimal', 'span 1'], ['paid', 'Paid on', '', 'date', 'none', 'span 1']],
};

export const PAY_LEADS = ['1 week', '2 weeks', '1 month'];
export const FUEL_BRANDS = [['Afriquia', 'Afriquia'], ['TotalEnergies', 'Total'], ['Winxo', 'Winxo'], ['Other', 'Other']];
export const QUICK_AMOUNTS = [100, 200, 300, 400];
export const KM_STEPS = [50, 100, 500];
export const UNTRACKED = ['Brake pads', 'Tires', 'Battery', 'Coolant', 'Brake fluid', 'Air filter', 'Fuel filter', 'Cabin filter'];

export const LEADS = ['1 week', '2 weeks', '30 days'];
export const LEAD_KMS = ['500 km', '1,000 km', '1,500 km'];

// Costs categories: [record kind, label, colour token]
export const COST_CATS = [
  ['Fuel', 'Fuel', 'var(--c1)'],
  ['Service', 'Service', 'var(--c2)'],
  ['Repairs', 'Repairs', 'var(--c3)'],
  ['Yearly', 'Insurance and tax', 'var(--c4)'],
];

// Fix urgency: [key, label, hint (filled with the oil km later), line colour, ring colour]
export const FIX_WHENS = [
  ['soon', 'Soon', 'Affects driving'],
  ['oil', 'Next visit', ''],
  ['any', 'Whenever', 'No rush'],
];
