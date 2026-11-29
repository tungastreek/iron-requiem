// Logic-only choreography comparison. Mesh traces are a coverage proxy;
// rendered frame histograms and audible identity still need active-play review.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const context = vm.createContext({});
for (const name of ['data/choreo','render/spectacle','battle/director','render/battle-vfx']) {
  vm.runInContext(fs.readFileSync(path.join(root,`js/${name}.js`),'utf8'),context);
}
const { SPECTACLE, BATTLE_DIRECTOR, BATTLE_VFX } = vm.runInContext('({SPECTACLE,BATTLE_DIRECTOR,BATTLE_VFX})',context);
const slice = ['rifle','vulcan','beam','megabeam','slash','punch','missile','plasma','gravity','finisher'];
const types = {
  rifle:'KIN', vulcan:'KIN', beam:'BEAM', megabeam:'BEAM', slash:'BLADE',
  punch:'KIN', missile:'EXPL', plasma:'PLAS', gravity:'GRAV', finisher:'SPIR'
};
const ticks = [.12,.28,.41,.57,.76,.92];

function meshTrace(profile) {
  return ['charge','travel','impact'].flatMap(phase=>ticks.map(progress=>{
    const meshes=[];
    const from=phase==='impact'? [930,354] : [314,339];
    const to=phase==='impact'? [314,339] : [930,354];
    BATTLE_VFX.layout((...mesh)=>meshes.push(mesh), phase, profile, progress, ...from, ...to, 565);
    let area=0, x=0, y=0;
    for (const m of meshes) {
      const weight=Math.max(0,m[4]*m[5]*m[10]);
      area+=weight; x+=m[1]*weight; y+=m[2]*weight;
    }
    return [meshes.map(m=>m[0]).sort().join('/'),area?x/area:0,area?y/area:0,area];
  }));
}

function describe(kind) {
  const finisher=kind==='finisher';
  const profile=SPECTACLE.profile(finisher?'spirit':kind,{
    name:kind,type:types[kind],pow:finisher?5400:3400,finisher
  });
  const sequence=BATTLE_DIRECTOR.compile(profile,{finisher});
  const sample=ticks.map(t=>sequence.evaluateAt(t*sequence.duration));
  const reaction=ticks.map(t=>{
    const frame={};
    BATTLE_DIRECTOR.reactionAt(sequence.design.reaction,t*350,1,frame);
    return [frame.x,frame.y,frame.tilt*120];
  });
  return {
    camera: sample.map(f=> [f.camera[0]*300, f.camera[1], (f.camera[2]-1)*180]),
    body: sample.map(f=>[f.actor[0]+f.actor[2]*560, f.actor[1]]),
    reaction,
    mesh:meshTrace(profile),
    impactInk:profile.ink,
    releaseBank:profile.family,
  };
}

function averageDistance(a,b) {
  return a.reduce((sum,frame,i)=>sum+Math.hypot(...frame.map((v,n)=>v-b[i][n])),0)/a.length;
}

function countDifferences(a,b) {
  const [topology,coverage] = a.mesh.reduce(([shape,extent],row,i)=>{
    const other=b.mesh[i];
    return [shape+Number(row[0]!==other[0]),
      extent+Math.hypot((row[1]-other[1])/6,(row[2]-other[2])/4,
        (Math.sqrt(row[3])-Math.sqrt(other[3]))/2)];
  },[0,0]);
  return [
    averageDistance(a.camera,b.camera)>9,
    averageDistance(a.body,b.body)>8,
    averageDistance(a.reaction,b.reaction)>5,
    topology>=5 || coverage/a.mesh.length>10,
    a.impactInk!==b.impactInk,
    a.releaseBank!==b.releaseBank,
  ].filter(Boolean).length;
}

for (const kind of SPECTACLE.kinds) {
  assert.ok(vm.runInContext('CHOREO',context)[SPECTACLE.profile(kind).family],kind+' has an authored shot track');
  const profile=SPECTACLE.profile(kind);
  const sequence=BATTLE_DIRECTOR.compile(profile);
  const continuation=BATTLE_DIRECTOR.compile(profile,{final:false});
  assert.equal(sequence.strikes.filter(s=>s.commit).length,1);
  assert.equal(continuation.strikes.filter(s=>s.commit).length,0);
  assert.equal(sequence.strikes.at(-1).contact,sequence.contact);
  for (const strike of sequence.strikes) assert.ok(strike.at<strike.contact);
  for (const progress of [0,.2,.4,.6,.8,1]) {
    const t=progress*sequence.duration;
    const frame=sequence.evaluateAt(t);
    assert.deepEqual(frame,sequence.evaluateAt(t),'evaluating a shot is repeatable');
    assert.ok([...frame.camera,...frame.actor].every(Number.isFinite));
  }
  assert.equal(sequence.evaluateAt(sequence.duration).beat,'result');
}

const shots=Object.fromEntries(slice.map(kind=>[kind,describe(kind)]));
let minimum=6;
const twins=[];
for (let i=0;i<slice.length;i++) {
  for (let j=i+1;j<slice.length;j++) {
    const a=slice[i],b=slice[j],distance=countDifferences(shots[a],shots[b]);
    minimum=Math.min(minimum,distance);
    if (distance<4) twins.push(`${a} / ${b}: ${distance}/6`);
  }
}
assert.deepEqual(twins,[],'Slice attacks with fewer than four distinct logic channels');
console.log(`PASS: ${SPECTACLE.kinds.length} authored timelines, ${slice.length} slice sequences, minimum ${minimum}/6 distinct logic channels`);
