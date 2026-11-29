// Map avatars follow form changes (review 2 §B): every reachable (mech, form) pair has
// its own sheet, the resolver switches on Sylph's mode and on the Alteon Zero upgrade.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const context = vm.createContext({});
for (const f of ['js/data/types.js', 'js/data/mechs.js', 'js/data/forms.js']) vm.runInContext(read(f), context, { filename: f });
const { MECHS, UNIT_FORMS: F } = vm.runInContext('({MECHS,UNIT_FORMS})', context);

// Sylph: robot by default, fighter after MAP.transform toggles u.mode.
const sylph = { mech: 'sylph', mode: 'robot' };
assert.equal(F.resolve(sylph).avatar, 'sylph_robot');
assert.equal(F.resolve({ mech: 'sylph' }).avatar, 'sylph_robot', 'unset mode uses the default robot form');
const before = F.key(sylph);
sylph.mode = sylph.mode === 'fighter' ? 'robot' : 'fighter';
assert.equal(F.resolve(sylph).avatar, 'sylph');
assert.notEqual(F.key(sylph), before, 'transform changes the cache key');
assert.equal(F.resolve(sylph).battle, 'sylph');

// Alteon Zero upgrade replaces the chassis id; it must not alias back to the old avatar.
assert.equal(F.resolve({ mech: 'alteonz' }).avatar, 'alteonz');
assert.equal(F.resolve({ mech: 'alteonz_s' }).avatar, 'alteonz_s');
assert.equal(F.resolve({ mech: 'alteonz' }).fallbackAvatar, 'alteon');

// Every reachable form of every chassis that has a dedicated avatar needs its own sheet.
const sheets = new Set(fs.readdirSync(path.join(root, 'assets/map-units')).filter(f => f.endsWith('.png')).map(f => f.slice(0, -4)));
const missing = [];
for (const mech of Object.keys(MECHS)) {
  const keys = F.avatarKeys(mech);
  const covered = keys.some(k => sheets.has(k)) || Object.keys(F.upgrades).includes(mech);
  if (!covered) continue; // no SD art yet for this chassis: the legacy sprite path draws it
  for (const k of keys) if (!sheets.has(k)) missing.push(`${mech} → ${k}`);
}
for (const [upgrade] of Object.entries(F.upgrades)) if (!sheets.has(upgrade)) missing.push(`${upgrade} (upgrade)`);
assert.deepEqual(missing, [], 'form avatars without a sheet');
for (const k of ['sylph_robot', 'alteonz', 'alteonz_s']) {
  const meta = JSON.parse(read(`assets/map-units/${k}.json`));
  assert.equal(meta.cell, 256); assert.deepEqual(meta.frames.idle, [0, 1, 2, 3]);
}

// The map draws through the resolver and animates both kinds of change.
const tactics = read('js/map/tactics.js'), units = read('js/render/map-units.js');
assert.match(tactics, /MAP_UNITS\.morph\(u, 'transform'\)/);
assert.match(tactics, /MAP_UNITS\.morph\(u, 'awaken'\)/);
assert.match(units, /UNIT_FORMS\.resolve\(u\)/);
assert.doesNotMatch(units, /alteonz:'alteon'/, 'no silent alias from Alteon Zero to Alteon');
console.log('PASS: Sylph robot/fighter and Alteon Zero forms resolve to their own map avatars');
