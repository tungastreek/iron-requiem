const assert = require('node:assert/strict');
const path = require('node:path');
const {simulate} = require('./campaign');

simulate(path.resolve(__dirname,'..'),'c1','A',true,17,{measure:`(async()=>{
  const hero = G.map.find('rei'), wing = G.map.find('mira');
  const foe = G.map.units.find(u=>u.team==='enemy');
  wing.x = hero.x + 1; wing.y = hero.y;
  // Give the harness direct control of selection to exercise all six frames
  // before they naturally join the campaign.
  const run = (mech,setup,verify) => {
    Object.assign(hero,{mech,en:50,will:100,moved:false,acted:false,moveDistance:0,buf:{},resonance:0,maneuverUsed:false});
    Object.assign(MAP.ui,{sel:hero,mode:'menu',origin:{x:1,y:1}});
    setup();
    const {skill,reason} = MAP.maneuverStatus(hero);
    if (reason) throw Error(mech+': '+reason);
    const used = MAP.useManeuver(hero);
    return used && hero.en===50-skill.cost && hero.maneuverUsed && MAP.ui.origin===null
      && !MAP.useManeuver(hero) && verify();
  };
  const aurora = run('alteon',()=>{hero.resonance=70;},()=>hero.resonance===100);
  const advanceRequired = (() => {
    hero.mech='alteon_s'; hero.maneuverUsed=false;
    return MAP.maneuverStatus(hero).reason==='Advance first' && !MAP.useManeuver(hero);
  })();
  const titan = run('alteon_s',()=>{hero.moved=true;hero.moveDistance=2;},()=>{
    const w=CB.weapons(foe)[0];
    const braced=CB.damage(foe,hero,w,'counter',false).dmg;
    hero.buf.braced=false;
    const bare=CB.damage(foe,hero,w,'counter',false).dmg;
    hero.buf.braced=true;
    CB.applyResult(foe,hero,{hit:false,w});
    if (!hero.buf.braced) return false;
    CB.applyResult(foe,hero,{hit:true,w,dmg:braced});
    return hero.will>=108 && !hero.buf.braced && braced===Math.round(bare*.7);
  });
  const interceptor = run('sylph',()=>{},()=>hero.buf.accel===3);
  const sniper = run('talos',()=>{},()=>{
    const w={...CB.weapons(hero)[0],acc:-30,crit:0};
    const aimed=CB.critChance(hero,foe,w);
    CB.applyResult(hero,foe,{hit:false,w:{...w,support:true}});
    if (!hero.buf.rangeLock) return false;
    CB.applyResult(hero,foe,{hit:false,w});
    return !hero.buf.rangeLock && aimed-CB.critChance(hero,foe,w)===15;
  });
  const bulwark=run('aegis',()=>{wing.buf.braced=false;},()=>wing.buf.braced && !hero.buf.braced);
  await MAP._qa.phaseStart('player');
  const relayExpired=!wing.buf.braced;
  const engineer=run('nautilus',()=>{wing.status={JAM:2};wing.en=1;},()=>!Object.keys(wing.status).length && wing.en===21);
  return {aurora,advanceRequired,titan,interceptor,sniper,bulwark,relayExpired,engineer};
})()`}).then(result=>{
  for (const [name,pass] of Object.entries(result)) assert.equal(pass,true,name);
  console.log('PASS: all six frame maneuvers, EN and one-use gates, first-hit protection, phase expiry, and lock consumption');
}).catch(error=>{console.error(error);process.exitCode=1;});
