// ===== Attack types, armor classes, effectiveness chart, status effects =====
'use strict';
const ATK = {
  KIN:  { name: 'Kinetic',   short: 'KIN',  color: '#e0c98a', desc: 'Solid rounds, fists and drills. Shreds light frames and beam coatings, glances off heavy plate.' },
  BEAM: { name: 'Beam',      short: 'BEAM', color: '#5cf2ff', desc: 'Focused particle streams. Cooks organic tissue, scattered by beam coating.' },
  PLAS: { name: 'Plasma',    short: 'PLS',  color: '#ff7a2e', desc: 'Superheated matter. Melts heavy armor and burns biomass, but Void bodies drink the heat.' },
  BLADE:{ name: 'Blade',     short: 'BLD',  color: '#dfe8ff', desc: 'Edges and claws. Carves light frames open, dulls on heavy plate and ship hulls.' },
  EXPL: { name: 'Explosive', short: 'EXP',  color: '#ffcc33', desc: 'Missiles and shells. Devastating against hulls and heavy units, evaded by light frames.' },
  GRAV: { name: 'Graviton',  short: 'GRV',  color: '#b06cff', desc: 'Compressed spacetime. Crushes heavy units, ships and Void bodies; organics flex with it.' },
  SPIR: { name: 'Spirit',    short: 'SPR',  color: '#7dffb0', desc: 'Resonance given form. The only true answer to the Void. Ships have no soul to wound.' },
};
const ARMOR = {
  HEAVY: { name: 'Heavy Plate', color: '#c9a36a', desc: 'Super robots and siege frames. Thick alloy that shrugs off bullets and blades.' },
  LIGHT: { name: 'Light Frame', color: '#8fd3ff', desc: 'Agile real robots. Fast but fragile against kinetics and blades.' },
  COAT:  { name: 'Beam Coat',   color: '#9affe0', desc: 'Ablative anti-beam lacquer. Beams scatter, but metal still cuts.' },
  BIO:   { name: 'Biomass',     color: '#9be86a', desc: 'Ourobor living tissue. Regrows, but burns and cooks easily.' },
  VOID:  { name: 'Void Body',   color: '#d48bff', desc: 'Vael posthuman matter. Resists most physics — but not resonance.' },
  HULL:  { name: 'Ship Hull',   color: '#b8c0cc', desc: 'Capital-ship plating. Huge targets, weak to explosives and gravity.' },
};
const VARIANTS = {
  elite: { name: 'Elite', prefix: 'Elite ', desc: 'Veteran frame: stronger hull, armor, mobility and targeting.', hp: 1.4, arm: 1.15, mob: 10, accuracy: 10, stats: 0, regenHP: 0, reward: 1.5, skills: ['prevail'], badge: '⌃', color: '#c8d8e8', filter: 'saturate(1.3) brightness(1.05)' },
  commander: { name: 'Commander', prefix: 'Cmdr. ', desc: 'Command link: nearby allies gain +10 hit and evasion.', hp: 1.8, arm: 1.2, mob: 0, accuracy: 0, stats: 15, regenHP: 0, reward: 2, skills: ['prevail', 'nerves'], badge: '★', color: '#ffd166', filter: 'saturate(1.15) brightness(1.06)' },
  corrupted: { name: 'Corrupted', prefix: 'Corrupted ', desc: 'Resonance infection: regenerates 5% HP; status chance +15 points.', hp: 1.5, arm: 1, mob: 0, accuracy: 0, stats: 0, regenHP: .05, reward: 1.75, status: 15, skills: [], badge: '✣', color: '#b57dff', filter: 'hue-rotate(35deg) saturate(1.4) brightness(.85)' },
};
// multiplier[attack][armor]
const CHART = {
  KIN:  { HEAVY: 0.75, LIGHT: 1.25, COAT: 1.25, BIO: 1.0,  VOID: 0.75, HULL: 1.0 },
  BEAM: { HEAVY: 1.0,  LIGHT: 1.1,  COAT: 0.5,  BIO: 1.25, VOID: 1.0,  HULL: 1.0 },
  PLAS: { HEAVY: 1.25, LIGHT: 1.0,  COAT: 0.85, BIO: 1.5,  VOID: 0.6,  HULL: 1.0 },
  BLADE:{ HEAVY: 0.75, LIGHT: 1.5,  COAT: 1.25, BIO: 1.25, VOID: 1.0,  HULL: 0.75 },
  EXPL: { HEAVY: 1.25, LIGHT: 0.75, COAT: 1.0,  BIO: 1.0,  VOID: 0.75, HULL: 1.5 },
  GRAV: { HEAVY: 1.5,  LIGHT: 1.0,  COAT: 1.0,  BIO: 0.75, VOID: 1.25, HULL: 1.25 },
  SPIR: { HEAVY: 1.0,  LIGHT: 1.0,  COAT: 1.0,  BIO: 1.25, VOID: 1.75, HULL: 0.6 },
};
function effLabel(m) {
  if (m >= 1.5) return { t: 'DEVASTATING', c: '#ff4d6d' };
  if (m > 1.0) return { t: 'EFFECTIVE', c: '#ffb347' };
  if (m === 1.0) return { t: 'NEUTRAL', c: '#9fb3c8' };
  if (m >= 0.75) return { t: 'RESISTED', c: '#7a8ca3' };
  return { t: 'IMMUNE-ISH', c: '#56657a' };
}

// Status effects (WoW-style debuffs). turns = duration in owner's phases
const STATUS = {
  BURN:  { name: 'Burn',        color: '#ff7a2e', icon: '🔥', turns: 2, desc: 'Loses 8% max HP at the start of each phase.' },
  SHOCK: { name: 'Shock',       color: '#ffe066', icon: '⚡', turns: 2, desc: 'Loses 25 EN per phase. Mobility −20. Disrupts unstable barriers.' },
  BREAK: { name: 'Armor Break', color: '#ff4d6d', icon: '⛨', turns: 2, desc: 'Armor value −35%.' },
  SLOW:  { name: 'Slow',        color: '#6ec6ff', icon: '❄', turns: 2, desc: 'Movement −2.' },
  JAM:   { name: 'Jammed',      color: '#b06cff', icon: '◎', turns: 2, desc: 'Accuracy −25%.' },
  SUPPRESSED: { name: 'Suppressed', color: '#ffe19a', icon: '⇣', turns: 2, desc: 'Movement −1.' },
  MARKED:     { name: 'Marked',     color: '#84dccf', icon: '⌖', turns: 2, desc: 'Attackers gain +15 hit.' },
  SILENCED:   { name: 'Silenced',   color: '#c0b2e2', icon: '∅', turns: 2, desc: 'Cannot use Will-gated weapons or finishers.' },
};

const TERRAIN = {
  '.': { name: 'Plains',   cost: 1, def: 0,  eva: 0,  col: '#2a3b2a' },
  f:   { name: 'Forest',   cost: 2, def: 5,  eva: 15, col: '#1f3a24' },
  m:   { name: 'Mountain', cost: 3, def: 20, eva: 10, col: '#3d3a35' },
  c:   { name: 'City',     cost: 1, def: 10, eva: 10, col: '#2b3040' },
  r:   { name: 'Ruins',    cost: 2, def: 15, eva: 5,  col: '#36302c' },
  w:   { name: 'Water',    cost: 3, def: 0,  eva: -10, col: '#15324d' },
  b:   { name: 'Base',     cost: 1, def: 20, eva: 10, col: '#30384a', heal: true },
  s:   { name: 'Space',    cost: 1, def: 0,  eva: 0,  col: '#070b16' },
  a:   { name: 'Debris',   cost: 2, def: 10, eva: 20, col: '#1a1d26' },
  h:   { name: 'Hive Flesh', cost: 2, def: 0, eva: 0, col: '#3a1f2a', hurt: true },
  x:   { name: 'Wall',     cost: 99, def: 0, eva: 0,  col: '#111' },
  v:   { name: 'Void Lattice', cost: 1, def: 5, eva: 5, col: '#1a0f2a' },
};

const TERRAIN_NOTE = {
  '.': 'Open ground. No cover.', f: 'Forest canopy: +15% evasion, +5% defense. Slows ground units.', m: 'High ground: +20% defense, and attackers standing here gain +10 hit and +5% damage.',
  c: 'Urban cover: +10% defense, +10% evasion.', r: 'Rubble: +15% defense, +5% evasion.', w: 'Water: −10% evasion for ground units; slow to cross.',
  b: 'Base: +20% defense, +10% evasion, and restores 15% HP/EN each phase.', s: 'Open space.', a: 'Debris field: +20% evasion, +10% defense.',
  h: 'Hive flesh: deals 5% max HP damage to non-Ourobor ground units each phase.', x: 'Impassable.', v: 'Vael lattice: +5% defense, +5% evasion; restores 3 SP each phase to anyone standing on it.',
};
// hidden things buried under tiles (revealed when a unit ends its move there)
const SECRETS = {
  cache:   { name: 'Supply Cache',    desc: 'Credits recovered.' },
  part:    { name: 'Buried Part',     desc: 'A spare part, intact.' },
  shard:   { name: 'Aurora Shard',    desc: 'The pilot gains +2 skill points.' },
  repair:  { name: 'Repair Crate',    desc: 'HP and EN fully restored.' },
  node:    { name: 'Resonance Node',  desc: 'Will +10 and SP +20.' },
  ambush:  { name: 'Ambush!',         desc: 'It was a trap.' },
};
const SPIRIT_TUNING = {
  focusHit:12, focusEvade:10, valor:1.55, ironwall:.60,
  guts:.35, mend:2400, mendRange:3, accel:2, ardor:8
};
const SPIRITS = {
  focus:   { name: 'Focus',     cost: 24, desc: '+12 accuracy and +10 evasion points until your next turn.' },
  strike:  { name: 'Strike',    cost: 24, desc: 'Your next main shot is guaranteed to hit unless the enemy has Alert.' },
  alert:   { name: 'Alert',     cost: 30, desc: 'Dodge the next attack, even if the attacker has Strike.' },
  valor:   { name: 'Valor',     cost: 49, desc: 'The next main hit deals 55% extra damage.' },
  ironwall:{ name: 'Iron Wall', cost: 30, desc: 'Take 40% less attack damage until your next turn.' },
  guts:    { name: 'Guts',      cost: 33, desc: 'Restore 35% of max HP.' },
  zeal:    { name: 'Zeal',      cost: 72, desc: 'Take one extra action this turn.' },
  ardor:   { name: 'Ardor',     cost: 26, desc: 'Gain 8 Will.' },
  accel:   { name: 'Accel',     cost: 16, desc: 'Gain 2 movement before moving this turn.' },
  mend:    { name: 'Mend',      cost: 31, desc: 'Restore 2,400 HP to yourself or a friendly frame within 3 tiles.' },
  rally:   { name: 'Rally',     cost: 46, desc: 'All friendly frames gain 5 Will.' },
  fortune: { name: 'Fortune',   cost: 23, desc: 'Double the credits from your next kill.' },
  insight: { name: 'Insight',   cost: 20, desc: 'Double EXP from your next battle.' },
  resolve: { name: 'Resolve',   cost: 90, desc: 'Prepare Focus, Strike and Valor with one command.' },
  cleanse: { name: 'Cleanse',   cost: 14, desc: 'Remove all status effects from your frame.' },
};

// The difficulty settings scale pressure without changing the chapter level curve.
const RULES = (() => {
  const modes = {
    easy: { name: 'Easy', attack: .8, defense: .9, damageCap:.60, retries: true, assist: true },
    normal: { name: 'Normal', attack: 1.08, defense: 1.04, damageCap:.76, retries: true, assist: true },
    hard: { name: 'Hard', attack: 1.22, defense: 1.10, retries: true, assist: false },
    requiem: { name: 'Requiem', attack: 1.32, defense: 1.16, retries: false, assist: false },
  };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const mode = save => modes[save?.difficulty] || modes.normal;
  function median(save) {
    const levels = (save?.roster || []).map(id => save.pilots[id]?.lvl).filter(Number.isFinite).sort((a, b) => a - b);
    if (!levels.length) return 1;
    return Math.round((levels[Math.floor((levels.length - 1) / 2)] + levels[Math.floor(levels.length / 2)]) / 2);
  }
  const enemyLevel = (base, level, assisted = false) => Math.max(1, clamp(base, level - 3, level + 2) - Number(assisted));
  function deployLimit(ch, save) {
    return Math.min(10, ch.deploy.length + 2, (Number(ch.num)<4 ? 7 : Number(ch.num)>=9 ? 9 : 8) + (save.refits?.wing || 0));
  }
  const expCap = level => 100 + 12 * (level - 1);
  const levelPP = level => 2 + (level % 5 === 0 ? 3 : 0);
  const earnedPP = level => 2 * level + 3 * Math.floor(level / 5);
  const catchUp = (level, partyLevel) => level <= partyLevel - 3 ? 1.5 : level >= partyLevel + 3 ? .75 : 1;
  return { modes, mode, clamp, median, enemyLevel, deployLimit, expCap, levelPP, earnedPP, catchUp };
})();

const REFITS = {
  wing: { name:'Reserve Hangar', cost:4, max:1, desc:'Deploy a fifth auxiliary frame where space permits.' },
  parts: { name:'Expansion Sockets', cost:5, max:1, desc:'Every frame gains a third equipment slot.' },
  bay: { name:'Triage Bay', cost:3, max:2, desc:'Restore an extra 3% max HP each friendly phase per rank.' },
  discount: { name:'Fabrication Shop', cost:3, max:2, desc:'Frame upgrades cost 8% less per rank.' },
  token: { name:'Retraining Voucher', cost:2, max:99, desc:'Spend one voucher to retrain a pilot for free.' },
};
