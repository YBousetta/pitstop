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

// Services the person added themselves (they live in the data, see store.js) join the list, so every screen can
// name them. Deleted ones stay known here: past entries still refer to them.
export function setCustomJobs(list) {
  for (const id of Object.keys(JOB)) if (JOB[id].custom) delete JOB[id];
  for (const s of list) JOB[s.id] = { id: s.id, n: s.n, t: 'labor', every: s.remOn ? s.every : 0, unit: s.unit || 'months', custom: true };
}

// The line under each collapsed group in the job list.
export const GROUP_HINTS = {
  Engine: 'Filters, belts, coolant',
  Brakes: 'Pads, discs, fluid',
  'Tires and wheels': 'New tires, rotation, alignment',
  Electrical: 'Battery, bulbs, wipers',
  Other: 'A/C, shocks, diagnostics, repairs',
};

export const REPAIR_JOBS = ['repair', 'punct', 'diag'];

// [key, label, placeholder, input type, inputmode, grid span]
export const JOB_FIELDS = {
  oil: [['spec', 'Oil', 'e.g. 5W-30, brand', 'text', 'text', 'span 2'], ['qty', 'Litres', '4.5', 'text', 'decimal', 'span 2']],
  part: [['brand', 'Brand', 'Optional', 'text', 'text', 'span 2']],
  qty: [['brand', 'Brand', 'Optional', 'text', 'text', 'span 2'], ['qty', 'How many', '4', 'text', 'numeric', 'span 2']],
  tires: [['brand', 'Brand', 'Optional', 'text', 'text', 'span 2'], ['size', 'Size', '205/60 R16', 'text', 'text', 'span 1'], ['qty', 'How many', '4', 'text', 'numeric', 'span 1']],
  labor: [],
  battery: [['brand', 'Brand', 'Optional', 'text', 'text', 'span 1'], ['spec', 'Capacity', 'e.g. 70 Ah', 'text', 'text', 'span 1'], ['warranty', 'Warranty until', '', 'date', 'none', 'span 2']],
  repair: [['what', 'What was fixed', 'e.g. EGR valve', 'text', 'text', 'span 2']],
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
export const KM_STEPS = [-50, -10, 10, 50];
export const UNTRACKED = ['Brake pads', 'Tires', 'Battery', 'Coolant', 'Brake fluid', 'Air filter', 'Fuel filter', 'Cabin filter'];

export const LEADS = ['1 week', '2 weeks', '30 days'];
export const LEAD_KMS = ['500 km', '1,000 km', '1,500 km'];

// Costs categories: [key, label, colour token]. The order fills the two legend columns top to bottom.
export const COST_CATS = [
  ['Fuel', 'Fuel', 'var(--c1)'],
  ['Service', 'Service', 'var(--c2)'],
  ['Repairs', 'Repairs', 'var(--c3)'],
  ['Wash', 'Car wash', 'var(--c5)'],
  ['Yearly', 'Payments', 'var(--c4)'],
  ['Other', 'Other', 'var(--c6)'],
];

// Car wash: [key, label]
export const WASH_TYPES = [['ext', 'Exterior'], ['full', 'Interior + exterior']];
export const WASH_EVERY = [['2w', '2 weeks', '2 weeks'], ['1m', 'Month', 'month'], ['2m', '2 months', '2 months']];
export const WASH_PICKS = [25, 30, 35, 50];

// Fix urgency: [key, label]
export const FIX_WHENS = [
  ['soon', 'Urgent'],
  ['oil', 'Next visit'],
  ['any', 'No rush'],
];
