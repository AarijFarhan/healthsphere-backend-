// A SMALL, hand-picked list of well-known interactions. It is NOT a complete drug
// database and NOT a substitute for a pharmacist or doctor. A combination that is
// missing here can still be dangerous. Have a pharmacist review any change.

export type Severity = 'high' | 'moderate' | 'low';

export const NO_MATCH_WARNING =
  'No known interaction found in our limited list. This does not mean the combination is safe. Ask a pharmacist or doctor.';

/** Generic name -> other names (brands and spellings) that mean the same medicine */
const DRUGS: Record<string, string[]> = {
  warfarin: ['coumadin', 'jantoven'],
  aspirin: ['disprin', 'ecotrin', 'loprin', 'acetylsalicylic acid'],
  ibuprofen: ['brufen', 'advil', 'motrin', 'nurofen'],
  naproxen: ['aleve', 'naprosyn', 'synflex'],
  diclofenac: ['voltaren', 'voltral'],
  'mefenamic acid': ['ponstan'],
  celecoxib: ['celebrex'],
  meloxicam: ['mobic'],
  indomethacin: ['indocin'],
  ketorolac: ['toradol'],
  lisinopril: ['zestril', 'prinivil'],
  enalapril: ['vasotec', 'renitec'],
  ramipril: ['altace', 'tritace'],
  captopril: ['capoten'],
  losartan: ['cozaar'],
  valsartan: ['diovan'],
  'sacubitril/valsartan': ['sacubitril', 'entresto'],
  spironolactone: ['aldactone'],
  // Only supplement names: "losartan potassium" is not a potassium supplement
  'potassium supplement': ['potassium chloride', 'potassium citrate', 'slow-k', 'k-dur'],
  metformin: ['glucophage'],
  'iodinated contrast': ['contrast', 'iohexol', 'iopamidol', 'iodixanol'],
  simvastatin: ['zocor'],
  lovastatin: ['mevacor'],
  clarithromycin: ['klaricid', 'biaxin'],
  erythromycin: ['erythrocin'],
  itraconazole: ['sporanox'],
  ketoconazole: [],
  gemfibrozil: ['lopid'],
  amlodipine: ['norvasc'],
  sildenafil: ['viagra', 'revatio'],
  tadalafil: ['cialis'],
  vardenafil: ['levitra'],
  nitroglycerin: ['glyceryl trinitrate', 'gtn', 'nitrostat', 'angised'],
  'isosorbide nitrate': ['isosorbide', 'isordil', 'imdur'],
  tramadol: ['tramal', 'ultram'],
  sertraline: ['zoloft'],
  fluoxetine: ['prozac'],
  paroxetine: ['paxil', 'seroxat'],
  citalopram: ['celexa'],
  escitalopram: ['lexapro', 'cipralex'],
  phenelzine: ['nardil'],
  tranylcypromine: ['parnate'],
  isocarboxazid: ['marplan'],
  moclobemide: [],
  selegiline: [],
  linezolid: ['zyvox'],
  dextromethorphan: [],
  clopidogrel: ['plavix'],
  omeprazole: ['prilosec', 'losec', 'risek'],
  esomeprazole: ['nexium'],
  digoxin: ['lanoxin'],
  amiodarone: ['cordarone'],
  verapamil: ['isoptin', 'calan'],
  metoprolol: ['lopressor'],
  atenolol: ['tenormin'],
  bisoprolol: ['concor'],
  propranolol: ['inderal'],
  carvedilol: [],
  methotrexate: ['trexall'],
  trimethoprim: ['co-trimoxazole', 'cotrimoxazole', 'septran', 'bactrim'],
  metronidazole: ['flagyl'],
  fluconazole: ['diflucan'],
  ciprofloxacin: ['cipro', 'ciproxin'],
  theophylline: [],
  tizanidine: ['zanaflex', 'sirdalud'],
  lithium: ['lithium carbonate', 'priadel'],
  hydrochlorothiazide: ['hctz'],
  allopurinol: ['zyloric', 'zyloprim'],
  azathioprine: ['imuran'],
  morphine: [],
  oxycodone: ['oxycontin'],
  codeine: [],
  fentanyl: [],
  alprazolam: ['xanax'],
  diazepam: ['valium'],
  lorazepam: ['ativan'],
  clonazepam: ['rivotril'],
  levothyroxine: ['thyroxine', 'synthroid'],
  'calcium carbonate': [],
  'ferrous sulfate': ['ferrous sulphate', 'ferrous fumarate', 'iron supplement'],
};

/** Names that only count when they are the whole entry, apart from the dose */
const WHOLE_ENTRY_ONLY: Record<string, string> = {
  potassium: 'potassium supplement',
  calcium: 'calcium carbonate',
  iron: 'ferrous sulfate',
};

const NSAIDS = ['ibuprofen', 'naproxen', 'diclofenac', 'mefenamic acid', 'celecoxib', 'meloxicam', 'indomethacin', 'ketorolac'];
const ACE_INHIBITORS = ['lisinopril', 'enalapril', 'ramipril', 'captopril'];
const ARBS = ['losartan', 'valsartan'];
const SSRIS = ['sertraline', 'fluoxetine', 'paroxetine', 'citalopram', 'escitalopram'];
const MAOIS = ['phenelzine', 'tranylcypromine', 'isocarboxazid', 'moclobemide', 'selegiline', 'linezolid'];
const NITRATES = ['nitroglycerin', 'isosorbide nitrate'];
const PDE5 = ['sildenafil', 'tadalafil', 'vardenafil'];
const BETA_BLOCKERS = ['metoprolol', 'atenolol', 'bisoprolol', 'propranolol', 'carvedilol'];
const OPIOIDS = ['tramadol', 'morphine', 'oxycodone', 'codeine', 'fentanyl'];
const BENZODIAZEPINES = ['alprazolam', 'diazepam', 'lorazepam', 'clonazepam'];

interface Rule {
  a: string[];
  b: string[];
  severity: Severity;
  description: string;
}

const rule = (a: string[], b: string[], severity: Severity, description: string): Rule => ({ a, b, severity, description });

export const RULES: Rule[] = [
  rule(['warfarin'], ['aspirin'], 'high', 'Higher risk of serious bleeding.'),
  rule(['warfarin'], NSAIDS, 'high', 'Anti-inflammatory painkillers with warfarin raise the risk of serious bleeding.'),
  rule(['warfarin'], ['clopidogrel'], 'high', 'Combined blood thinning raises the risk of serious bleeding.'),
  rule(['warfarin'], ['amiodarone'], 'high', 'Amiodarone can strengthen warfarin and cause bleeding; INR needs close checks.'),
  rule(['warfarin'], ['metronidazole'], 'high', 'Metronidazole can strengthen warfarin and cause bleeding.'),
  rule(['warfarin'], ['fluconazole'], 'high', 'Fluconazole can strengthen warfarin and cause bleeding.'),
  rule(['warfarin'], ['trimethoprim'], 'high', 'This antibiotic can strengthen warfarin and cause bleeding.'),
  rule(['aspirin'], ['ibuprofen'], 'moderate', 'Ibuprofen can weaken the heart protection of low-dose aspirin and adds stomach bleeding risk.'),
  rule(ACE_INHIBITORS, NSAIDS, 'moderate', 'May weaken blood pressure control and harm the kidneys.'),
  rule(ACE_INHIBITORS, ['spironolactone'], 'high', 'Can raise potassium to dangerous levels; blood tests are needed.'),
  rule(ACE_INHIBITORS, ['potassium supplement'], 'high', 'Can raise potassium to dangerous levels.'),
  rule(ARBS, ['spironolactone', 'potassium supplement'], 'high', 'Can raise potassium to dangerous levels.'),
  rule(ACE_INHIBITORS, ARBS, 'high', 'Higher risk of high potassium, low blood pressure and kidney injury.'),
  rule(ACE_INHIBITORS, ['sacubitril/valsartan'], 'high', 'Must not be combined: risk of dangerous swelling (angioedema).'),
  rule(['metformin'], ['iodinated contrast'], 'moderate', 'Metformin may need to be paused around contrast scans, especially with kidney problems.'),
  rule(['simvastatin', 'lovastatin'], ['clarithromycin', 'erythromycin'], 'high', 'Can cause serious muscle damage (rhabdomyolysis).'),
  rule(['simvastatin', 'lovastatin'], ['itraconazole', 'ketoconazole'], 'high', 'Can cause serious muscle damage (rhabdomyolysis).'),
  rule(['simvastatin', 'lovastatin'], ['gemfibrozil'], 'high', 'Higher risk of serious muscle damage.'),
  rule(['simvastatin'], ['amlodipine'], 'moderate', 'Raises simvastatin levels; the simvastatin dose is usually limited.'),
  rule(PDE5, NITRATES, 'high', 'Must not be combined: blood pressure can fall dangerously.'),
  rule(['tramadol'], SSRIS, 'high', 'Risk of serotonin syndrome and seizures.'),
  rule(SSRIS, MAOIS, 'high', 'Risk of life-threatening serotonin syndrome.'),
  rule(['tramadol', 'dextromethorphan'], MAOIS, 'high', 'Risk of life-threatening serotonin syndrome.'),
  rule(SSRIS, [...NSAIDS, 'aspirin'], 'moderate', 'Higher risk of stomach bleeding.'),
  rule(['clopidogrel'], ['omeprazole', 'esomeprazole'], 'moderate', 'May make clopidogrel less effective.'),
  rule(['digoxin'], ['amiodarone'], 'high', 'Raises digoxin levels and can cause toxicity.'),
  rule(['digoxin'], ['verapamil'], 'high', 'Raises digoxin levels and can slow the heart too much.'),
  rule(['digoxin'], ['clarithromycin'], 'high', 'Raises digoxin levels and can cause toxicity.'),
  rule(BETA_BLOCKERS, ['verapamil'], 'high', 'Can cause a very slow heartbeat, heart block or heart failure.'),
  rule(['methotrexate'], [...NSAIDS, 'aspirin'], 'high', 'Can raise methotrexate to toxic levels; needs medical supervision.'),
  rule(['methotrexate'], ['trimethoprim'], 'high', 'Can cause serious bone marrow suppression.'),
  rule(['lithium'], NSAIDS, 'high', 'Can raise lithium to toxic levels.'),
  rule(['lithium'], [...ACE_INHIBITORS, 'hydrochlorothiazide'], 'high', 'Can raise lithium to toxic levels.'),
  rule(OPIOIDS, BENZODIAZEPINES, 'high', 'Can cause extreme sleepiness, slowed breathing and death.'),
  rule(['theophylline'], ['ciprofloxacin'], 'high', 'Can raise theophylline to toxic levels, including seizures.'),
  rule(['tizanidine'], ['ciprofloxacin'], 'high', 'Must not be combined: severe low blood pressure and sleepiness.'),
  rule(['allopurinol'], ['azathioprine'], 'high', 'Can cause severe bone marrow suppression.'),
  rule(['levothyroxine'], ['calcium carbonate', 'ferrous sulfate'], 'low', 'Reduces thyroid medicine absorption; the doses should be taken hours apart.'),
];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const PATTERNS = Object.entries(DRUGS).map(([generic, others]) => ({
  generic,
  pattern: new RegExp(`(^|[^a-z])(${[generic, ...others].map(escape).join('|')})($|[^a-z])`),
}));

/** Generic names found in one entry such as "Brufen 400mg" */
function findDrugs(entry: string): string[] {
  const text = entry.toLowerCase().trim();
  const found = PATTERNS.filter(({ pattern }) => pattern.test(text)).map(({ generic }) => generic);
  const nameOnly = text.replace(/\d+(\.\d+)?\s*(mg|mcg|g|ml|meq|iu)?\b/g, '').replace(/\b(tablets?|supplements?)\b/g, '').trim();
  if (WHOLE_ENTRY_ONLY[nameOnly]) found.push(WHOLE_ENTRY_ONLY[nameOnly]);
  // "sacubitril/valsartan" is one product, not an added valsartan
  return found.includes('sacubitril/valsartan') ? found.filter((name) => name !== 'valsartan') : found;
}

const display = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
const ORDER: Record<Severity, number> = { high: 0, moderate: 1, low: 2 };

export function checkInteractions(medications: string[]) {
  const present = new Set(medications.flatMap(findDrugs));
  const interactions = new Map<string, { drugs: string[]; severity: Severity; description: string }>();

  for (const { a, b, severity, description } of RULES) {
    for (const first of a.filter((name) => present.has(name))) {
      for (const second of b.filter((name) => present.has(name))) {
        const key = [first, second].sort().join('+');
        if (!interactions.has(key)) {
          interactions.set(key, { drugs: [display(first), display(second)], severity, description });
        }
      }
    }
  }

  return {
    interactions: [...interactions.values()].sort((x, y) => ORDER[x.severity] - ORDER[y.severity]),
    warnings: interactions.size ? [] : [NO_MATCH_WARNING],
    checked: medications.length,
    limited: true as const,
  };
}
