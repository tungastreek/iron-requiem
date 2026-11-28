const assert = require('node:assert/strict');
const path = require('node:path');
const {simulate} = require('./campaign');

simulate(path.resolve(__dirname,'..'),'c9','A',false,17,{measure:`(async()=>{
  const hero=G.map.find('rei'), herald=G.map.find('ixion');
  const max=CB.mstats(hero);
  hero.hp=Math.ceil(max.hp/3);hero.en=0;
  const before=hero.hp;
  herald.hp=0;
  G.map.defeatedTurn.ixion=1;
  await MAP._qa.runEvents();
  const emperor=G.map.find('aurelion');
  if(!emperor) throw Error('Emperor never deployed');
  const recovery={hp:hero.hp-before,en:hero.en};
  await MAP._qa.runEvents();
  const repeated=hero.hp-before!==recovery.hp || hero.en!==recovery.en;
  const rifle={...CB.weapons(hero)[0],type:'KIN'};
  const guarded=CB.damage(hero,emperor,rifle,'counter',false);
  emperor.status.SHOCK=2;
  const unguarded=CB.damage(hero,emperor,rifle,'counter',false);
  return {recovery,expected:{hp:Math.round(max.hp*.20),en:Math.round(max.en*.35)},repeated,shield:!!guarded.barrier,shock:!unguarded.barrier};
})()`}).then(check=>{
  assert.equal(check.recovery.hp,check.expected.hp);
  assert.equal(check.recovery.en,check.expected.en);
  assert(!check.repeated);
  assert(check.shield&&check.shock);
  console.log('PASS: one-time post-Herald resupply, Emperor spawn, and Shock interruption of the prism');
}).catch(error=>{console.error(error);process.exitCode=1;});
