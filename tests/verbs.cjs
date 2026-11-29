// Map verbs (HANDOFF_V4 §4.3): each weapon family does something on the grid.
// Runs inside the campaign simulator so the real combat and map rules apply.
const assert = require('node:assert/strict');
const path = require('node:path');
const { simulate } = require('./campaign');

simulate(path.resolve(__dirname, '..'), 'c1', 'A', true, 17, { measure: `(async()=>{
  const st=G.map, hero=st.find('rei');
  const foes=st.units.filter(u=>u.team==='enemy');
  // Clear the row so geometry is exact: target east of the hero, one behind it, one beside it.
  const [a,b,c]=foes;
  // Park every other unit (allies included) far from the test row.
  st.units.filter(u=>![hero,a,b,c].includes(u)).forEach((u,i)=>{u.x=st.w-1-i%4;u.y=st.h-1-Math.floor(i/4);});
  hero.x=2; hero.y=4; a.x=3; a.y=4; b.x=4; b.y=4; c.x=3; c.y=5;
  const ids=list=>list.map(u=>u.uid).sort((x,y)=>x-y);
  const geometry={
    pierce:ids(VERBS.spillTargets(st,hero,a,'pierce')), splash:ids(VERBS.spillTargets(st,hero,a,'splash')),
    chain:ids(VERBS.spillTargets(st,hero,a,'chain')), expectB:b.uid, expectC:c.uid,
  };
  const family={harpoon:VERBS.of({anim:'harpoon'}),lightning:VERBS.of({anim:'lightning'}),rifle:VERBS.of({anim:'rifle'}),
    finisher:VERBS.of({anim:'lightning',finisher:true}),override:VERBS.of({anim:'rifle',verb:'mark'}),optOut:VERBS.of({anim:'lightning',verb:null})};
  // Status verbs through the combat rules.
  const move0=CB.mstats(a).move; a.status.SUPPRESSED=2; const move1=CB.mstats(a).move; delete a.status.SUPPRESSED;
  const probe=W('Probe rifle','KIN',2000,1,4,{anim:'rifle',idx:9});
  const hit0=CB.forecast(hero,a,probe,'none').hit; a.status.MARKED=2; const hit1=CB.forecast(hero,a,probe,'none').hit; delete a.status.MARKED;
  const gated=W('Probe lance','BEAM',4000,1,4,{anim:'megabeam',will:100,idx:10}); hero.will=150; hero.en=999;
  const open=CB.usable(hero,gated,1,false); hero.status.SILENCED=2; const shut=CB.usable(hero,gated,1,false); delete hero.status.SILENCED;
  // Integration: a chain hit spills damage onto a second enemy on the board.
  const hpBefore=b.hp+c.hp;
  const chainWeapon=W('Probe arc','BEAM',2600,1,3,{anim:'lightning',acc:300,idx:11});
  for (let i=0;i<4 && b.hp+c.hp===hpBefore && a.hp>0;i++) { hero.acted=false; hero.en=999; await MAP._qa.battle(hero,a,chainWeapon); }
  const spilled=hpBefore-(b.hp+c.hp);
  // Scorch leaves a burning tile that ignites a ground unit at the next round.
  const torch=W('Probe torch','PLAS',600,1,3,{anim:'plasma',acc:300,idx:12});
  const target=[a,b,c].find(u=>u.hp>0);
  let lit=false;
  for (let i=0;i<4 && !lit && target.hp>0;i++) { hero.acted=false; hero.en=999; await MAP._qa.battle(hero,target,torch); lit=VERBS.burningAt(st,target.x,target.y); }
  if (target.hp>0) { delete target.status.BURN; await MAP._qa.phaseStart('player'); }
  return {geometry,family,move0,move1,hit0,hit1,open,shut,spilled,lit,burnt:target.hp>0?!!target.status.BURN:true};
})()` }).then(raw => {
  const r = JSON.parse(JSON.stringify(raw)); // values come from the simulator's VM realm
  if (process.env.VERBS_DEBUG) console.log(JSON.stringify(r));
  assert.deepEqual(r.geometry.pierce, [r.geometry.expectB], 'pierce hits the unit directly behind');
  assert.deepEqual(r.geometry.splash, [r.geometry.expectB, r.geometry.expectC].sort((x, y) => x - y), 'splash hits orthogonal neighbours');
  assert.equal(r.geometry.chain.length, 1, 'chain picks one nearby enemy');
  assert.deepEqual(r.family, { harpoon: 'reel', lightning: 'chain', rifle: null, finisher: null, override: 'mark', optOut: null });
  assert.equal(r.move1, Math.max(1, r.move0 - 1), 'Suppressed moves one less');
  assert.equal(r.hit1, Math.min(95, r.hit0 + 15), 'Marked targets are easier to hit');
  assert.equal(r.open, null); assert.equal(r.shut, 'silenced', 'Silenced blocks Will-gated weapons');
  assert(r.spilled > 0, 'chain damage reached a second enemy');
  assert(r.lit, 'scorch leaves a burning tile'); assert(r.burnt, 'burning tile ignites a ground unit');
  console.log('PASS: map verbs (pierce, splash, chain, suppress, mark, silence, scorch) through real combat');
}).catch(error => { console.error(error); process.exitCode = 1; });
