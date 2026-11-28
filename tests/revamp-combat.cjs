const assert = require('node:assert/strict');
const path = require('node:path');
const {simulate} = require('./campaign');

simulate(path.resolve(__dirname,'..'),'c1','A',true,17,{measure:`(async()=>{
  const pilot=G.map.find('rei'), target=G.map.units.find(u=>u.team==='enemy');
  const rifle=CB.weapons(pilot).find(w=>w.name.includes('Rifle'));
  const rail=W('Test Rail','KIN',4000,3,12,{anim:'railgun',ammo:6});
  let allRanges=true;
  for(const m of Object.values(MECHS)) for(const w of m.weapons) {
    allRanges &&= w.rmin<=w.rmax && w.rmax<=7 && w.moveMax<=w.rmax && w.moveMax<=4;
  }
  const stationary=CB.weaponRange(rifle);
  const mobile=CB.weaponRange(rifle,true);
  const base=CB.hitChance(pilot,target,{...rifle,acc:-23},'counter');
  const enemyGun={...CB.weapons(target)[0],acc:-7};
  const incoming=CB.hitChance(target,pilot,enemyGun,'counter');
  const sp=pilot.sp, price=CLASSES.spiritCost(pilot,'focus',SAVE);
  const cast=await MAP.useSpirit(pilot,'focus');
  const accuracy=CB.hitChance(pilot,target,{...rifle,acc:-23},'counter')-base;
  const evade=incoming-CB.hitChance(target,pilot,enemyGun,'counter');
  const repeat=await MAP.useSpirit(pilot,'strike');
  const spend=sp-pilot.sp;
  const rejected=MAP.spiritStatus(pilot,'focus');
  await MAP._qa.phaseStart('player');
  return {
    allRanges, stationary, mobile, rail:CB.weaponRange(rail), railMobile:CB.weaponRange(rail,true),
    railClose:CB.usable(pilot,rail,2,false,false,target),
    railMoved:CB.usable(pilot,rail,4,true,false,target),
    cast,repeat,spend,price,accuracy,evade,rejected,reset:!pilot.spiritUsed&&!pilot.buf.focus,
  };
})()`}).then(check=>{
  assert(check.allRanges);
  assert.equal(check.stationary.max,4);
  assert.equal(check.mobile.max,3);
  assert.equal(check.rail.max,7);
  assert.equal(check.railMobile.max,0);
  assert.equal(check.railClose,'range');
  assert.equal(check.railMoved,'move');
  assert(check.cast);
  assert(!check.repeat);
  assert.equal(check.spend,check.price);
  assert.equal(check.price,24);
  assert.equal(check.accuracy,12);
  assert.equal(check.evade,10);
  assert.equal(check.rejected,'Spirit already used this turn');
  assert(check.reset);
  console.log('PASS: stationary/mobile reach, rail dead zone, Focus cost and combat modifiers, one cast per turn, phase reset');
}).catch(error=>{console.error(error);process.exitCode=1;});
