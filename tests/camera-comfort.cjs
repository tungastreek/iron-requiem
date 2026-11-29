// Camera comfort budget for every attack family (ir-battle-director, review 2 §A).
// Samples the real compile() + framing() at 120 Hz on the default battle layout.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({});
for (const name of ['data/choreo', 'render/spectacle', 'battle/director']) {
  vm.runInContext(fs.readFileSync(path.join(root, `js/${name}.js`), 'utf8'), context);
}
const { SPECTACLE, BATTLE_DIRECTOR: D } = vm.runInContext('({SPECTACLE,BATTLE_DIRECTOR})', context);
const W = 1280, H = 720, start = 330, target = 950, coreY = 410;
const LIMIT = { pan: 1.2, zoom: 1.5, hold: .45, reversals: 1, cutsStandard: 3, cutsSpecial: 5 };
const RANGE = { standard: [1400, 3000], special: [2200, 4200], finisher: [2400, 5000] };

function measure(profile, opts) {
  const seq = D.compile(profile, opts);
  const dt = 1000 / 120;
  let prev = null, peakPan = 0, peakZoom = 0, still = 0, n = 0, reversals = 0, lastSign = 0, cuts = 0, whips = 0;
  for (const s of seq.shots) { if (s.cut) cuts++; if (s.whip) whips++; }
  for (let t = 0; t <= seq.duration; t += dt) {
    const o = seq.evaluateAt(t);
    const f = D.framing({ camera: o.camera, close: o.close }, start, target, W, H, {}, coreY, coreY);
    if (prev) {
      const shotNow = seq.shots.find(s => t < s.end) || seq.shots.at(-1);
      const crossed = seq.shots.some(s => s.cut && s.start > t - dt && s.start <= t);
      const vx = (f.x - prev.x) / W / (dt / 1000), vy = (f.y - prev.y) / W / (dt / 1000);
      const vz = (f.zoom - prev.zoom) / (dt / 1000);
      if (!crossed && !shotNow.whip) {
        peakPan = Math.max(peakPan, Math.hypot(vx, vy));
        peakZoom = Math.max(peakZoom, Math.abs(vz));
      }
      if (Math.hypot(vx, vy) < .05 && Math.abs(vz) < .1) still++;
      n++;
      const sign = Math.abs(vx) > .25 && !crossed ? Math.sign(vx) : 0;
      if (sign && lastSign && sign !== lastSign) reversals++;
      if (sign) lastSign = sign;
      if (crossed) lastSign = 0;
    }
    prev = f;
  }
  return { seq, peakPan, peakZoom, hold: still / n, reversals: reversals / (seq.duration / 1000), cuts, whips };
}

const rows = [], failures = [];
for (const kind of SPECTACLE.kinds) {
  for (const variant of ['standard', 'special', 'finisher']) {
    const weapon = variant === 'standard' ? { name: kind, pow: 3200 } : variant === 'special'
      ? { name: kind, pow: 4800, big: true } : { name: kind, pow: 5400, finisher: true };
    const profile = SPECTACLE.profile(kind, weapon);
    for (const camera of ['full', 'gentle']) {
      const m = measure(profile, { final: true, finisher: variant === 'finisher', camera });
      const label = `${kind}/${variant}/${camera}`;
      const special = variant !== 'standard';
      const [lo, hi] = RANGE[variant];
      const checks = [
        [m.peakPan <= LIMIT.pan, `pan ${m.peakPan.toFixed(2)} w/s`],
        [m.peakZoom <= LIMIT.zoom, `zoom ${m.peakZoom.toFixed(2)} /s`],
        [m.hold >= LIMIT.hold, `held ${(m.hold * 100).toFixed(0)}%`],
        [m.reversals <= LIMIT.reversals, `reversals ${m.reversals.toFixed(1)}/s`],
        [m.cuts <= (special ? LIMIT.cutsSpecial : LIMIT.cutsStandard), `cuts ${m.cuts}`],
        [m.whips <= (camera === 'gentle' ? 0 : 1), `whips ${m.whips}`],
        [m.seq.duration >= lo && m.seq.duration <= hi, `duration ${Math.round(m.seq.duration)} ms`],
      ];
      for (const [ok, what] of checks) if (!ok) failures.push(`${label}: ${what}`);
      if (camera === 'full') rows.push([label, Math.round(m.seq.duration), m.peakPan.toFixed(2), m.peakZoom.toFixed(2), (m.hold * 100).toFixed(0) + '%', m.reversals.toFixed(1), m.cuts, m.whips]);
    }
  }
}
// Static camera never moves.
const flat = measure(SPECTACLE.profile('beam', { pow: 5000, big: true }), { camera: 'static', finisher: true });
assert.equal(flat.peakPan, 0); assert.equal(flat.peakZoom, 0);

if (process.argv.includes('--table')) {
  console.log('attack/variant | ms | pan w/s | zoom /s | held | reversals/s | cuts | whips');
  for (const r of rows) console.log(r.join(' | '));
}
assert.deepEqual(failures, [], 'camera comfort budget');
console.log(`PASS: ${rows.length} attack variants inside the camera comfort budget`);
