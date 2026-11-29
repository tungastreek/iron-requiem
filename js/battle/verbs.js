// Map verbs: the gameplay half of attack identity (HANDOFF_V4 §4.3). Each weapon family
// gets one single-target effect that plays out on the grid after the exchange, so
// families differ in what they do, not only in how they look. A weapon can override
// its family with `verb:'name'` or opt out with `verb:null`.
'use strict';
const VERBS = (() => {
  const byAnim = {
    harpoon: 'reel', gravity: 'pull', vulcan: 'suppress', plasma: 'scorch', breath: 'scorch',
    sonar: 'mark', nullring: 'silence', lightning: 'chain', railgun: 'pierce', megabeam: 'pierce',
    missile: 'splash',
  };
  const info = {
    reel:     { label: 'REEL',     color: '#ffb347', desc: 'Drags the target 1 tile toward the attacker.' },
    pull:     { label: 'PULL',     color: '#b06cff', desc: 'Gravity drags the target 1 tile toward the attacker.' },
    suppress: { label: 'SUPPRESS', color: '#ffe19a', desc: 'Target moves 1 tile less in its next phase.' },
    scorch:   { label: 'SCORCH',   color: '#ff7a2e', desc: 'The target tile burns for 2 rounds; ground units there catch Burn.' },
    mark:     { label: 'MARK',     color: '#84dccf', desc: 'Allies gain +15 hit against the target until its next phase ends.' },
    silence:  { label: 'SILENCE',  color: '#c0b2e2', desc: 'Target cannot use Will-gated weapons or finishers in its next phase.' },
    chain:    { label: 'CHAIN',    color: '#fce17b', desc: 'Arcs to the nearest other enemy within 2 tiles for 30% damage.' },
    pierce:   { label: 'PIERCE',   color: '#6ce5df', desc: 'Hits the unit directly behind the target for 50% damage.' },
    splash:   { label: 'SPLASH',   color: '#fa674a', desc: 'Enemies next to the target take 20% damage.' },
  };
  const STATUS_OF = { suppress: 'SUPPRESSED', mark: 'MARKED', silence: 'SILENCED' };
  const SPILL = { chain: .3, pierce: .5, splash: .2 };

  function of(w) {
    if (!w || w.support) return null;
    if (w.verb === null) return null;
    if (w.verb && info[w.verb]) return w.verb;
    if (w.finisher || w.combo) return null;
    return byAnim[w.anim] || null;
  }
  // Who gets to use verbs: every player and ally unit, but on the enemy side only bosses,
  // named pilots and elite / commander / corrupted variants (HANDOFF_V4 §4.3), so grunts
  // stay simple and the threat is readable.
  function active(u, w) {
    const v = of(w);
    if (!v || !u) return v;
    if (u.team !== 'enemy') return v;
    const named = u.pilot && typeof PILOTS !== 'undefined' && PILOTS[u.pilot];
    return u.boss || u.variant || named ? v : null;
  }
  const label = w => { const v = of(w); return v ? info[v].label : null; };
  const describe = w => { const v = of(w); return v ? `${info[v].label} · ${info[v].desc}` : null; };
  const foes = (a, b) => (a.team === 'enemy') !== (b.team === 'enemy');

  // Secondary targets for chain / pierce / splash on the current board.
  function spillTargets(st, a, d, verb) {
    const live = st.units.filter(u => u.hp > 0 && u !== d && u !== a && foes(a, u));
    if (verb === 'chain') {
      const near = live.map(u => [u, Math.abs(u.x - d.x) + Math.abs(u.y - d.y)]).filter(([, n]) => n <= 2)
        .sort((x, y) => x[1] - y[1] || x[0].uid - y[0].uid);
      return near.length ? [near[0][0]] : [];
    }
    if (verb === 'pierce') {
      let dx = Math.sign(d.x - a.x), dy = Math.sign(d.y - a.y);
      if (Math.abs(d.x - a.x) >= Math.abs(d.y - a.y)) dy = 0; else dx = 0;
      const behind = st.unitAt(d.x + dx, d.y + dy);
      return behind && behind.hp > 0 && foes(a, behind) ? [behind] : [];
    }
    if (verb === 'splash') return live.filter(u => Math.abs(u.x - d.x) + Math.abs(u.y - d.y) === 1);
    return [];
  }

  // Applies the verb after an exchange. hooks: { floater, pull, sleep, damage(target,amount) }.
  async function apply(st, a, d, w, res, hooks) {
    const verb = active(a, w);
    if (!verb || !res?.hit) return null;
    const meta = info[verb];
    if (STATUS_OF[verb]) {
      if (d.hp <= 0) return null;
      const id = STATUS_OF[verb];
      d.status[id] = Math.max(d.status[id] || 0, STATUS[id].turns);
      hooks.floater(d.x, d.y, meta.label, meta.color, 13);
      return verb;
    }
    if (verb === 'reel' || verb === 'pull') return (await hooks.pull(verb)) ? verb : null;
    if (verb === 'scorch') {
      st.burning ||= {};
      st.burning[d.x + ',' + d.y] = 2;
      hooks.floater(d.x, d.y, meta.label, meta.color, 13);
      return verb;
    }
    const targets = spillTargets(st, a, d, verb);
    for (const t of targets) {
      const amount = Math.max(1, Math.round((res.dmg || 0) * SPILL[verb]));
      await hooks.damage(t, amount, meta);
    }
    return targets.length ? verb : null;
  }

  // Called at the start of each round: burning tiles tick down and ignite ground units.
  function burnTick(st, isGround, floater) {
    if (!st.burning) return;
    for (const key of Object.keys(st.burning)) {
      const [x, y] = key.split(',').map(Number);
      const u = st.unitAt(x, y);
      if (u && u.hp > 0 && isGround(u)) { u.status.BURN = Math.max(u.status.BURN || 0, STATUS.BURN.turns); floater(x, y, 'BURNING', '#ff7a2e', 12); }
      if (--st.burning[key] <= 0) delete st.burning[key];
    }
  }
  const burningAt = (st, x, y) => !!st.burning?.[x + ',' + y];

  return { of, active, label, describe, info, apply, spillTargets, burnTick, burningAt, STATUS_OF, SPILL };
})();
