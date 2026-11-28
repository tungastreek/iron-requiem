const assert = require('node:assert/strict');
const path = require('node:path');
const {simulate} = require('./campaign');

simulate(path.resolve(__dirname,'..'),'c1','A',true,17,{measure:`(async()=>{
  const shooter=G.map.find('rei'), responder=G.map.units.find(u=>u.team==='enemy');
  const siege=W('Test siege', 'KIN',3000,2,6,{ammo:4,anim:'cannon',idx:8});
  const light=W('Test sidearm','KIN',1200,1,2,{ammo:4,anim:'vulcan',idx:9,acc:-15});
  const base=CB.forecast(responder,shooter,{...light,counter:true},'none').hit;
  const prior=CB.responseForecast(responder,shooter,light,siege).hit;
  const clean=(shooter.recoil||0)===0;
  CB.spend(shooter,{...siege,support:true});
  const supportsKeepCover=(shooter.recoil||0)===0;
  CB.spend(shooter,{...siege,counter:true});
  const countersKeepCover=(shooter.recoil||0)===0;
  CB.spend(shooter,siege);
  const live=CB.forecast(responder,shooter,{...light,counter:true},'none').hit;
  const visible=shooter.recoil;
  CB.spend(shooter,siege);
  const noStack=shooter.recoil===visible && CB.responseForecast(responder,shooter,light,siege).hit===live;
  await MAP._qa.phaseStart('player');
  return {base,prior,clean,supportsKeepCover,countersKeepCover,live,visible,noStack,reset:shooter.recoil===0};
})()`}).then(r=>{
  assert(r.clean&&r.supportsKeepCover&&r.countersKeepCover&&r.noStack&&r.reset);
  assert.equal(r.visible,12);
  assert.equal(r.prior,r.base+12);
  assert.equal(r.live,r.prior);
  console.log('PASS: main siege recoil, forecast parity, no stacking, support/return fire exceptions and phase expiry');
}).catch(error=>{console.error(error);process.exitCode=1;});
