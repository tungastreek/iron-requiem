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
for(const [reaction,duration,distance] of [['launch',435,117],['hurl',460,138]]) {
  const sample={};
  BATTLE_DIRECTOR.reactionAt(reaction,duration*.22,1,sample);
  assert(Math.abs(sample.x-distance)<.01 && sample.y<0 && sample.tilt>0);
  assert.notEqual(sample.squash,1);
}
// Specials (big, combo, finisher) open on an attacker close-up; ordinary attacks stay wide.
const special=SPECTACLE.profile('punch',{name:'Rocket Knuckle',pow:4800,big:true});
const show=BATTLE_DIRECTOR.compile(special);
const close=show.evaluateAt(special.charge*.25);
assert.equal(BATTLE_DIRECTOR.compile(SPECTACLE.profile('punch')).evaluateAt(100).close,false,'ordinary punches stay wide');
const leftFrame={},rightFrame={};
BATTLE_DIRECTOR.framing(close,330,950,1280,720,leftFrame);
BATTLE_DIRECTOR.framing(close,950,330,1280,720,rightFrame);
assert(leftFrame.zoom>=1.6 && leftFrame.zoom<=2.1,'special close-up within the comfort zoom band');
assert(Math.abs(leftFrame.x+rightFrame.x)<.01,'Right-side close-up mirrors the left');
console.log(`PASS: ${SPECTACLE.kinds.length} authored timelines, ${slice.length} slice sequences, minimum ${minimum}/6 distinct logic channels`);

// Optional browser gate against a served checkout. Sample the playable lab's
// canvas against the same frame with the effects disabled.
async function renderedIdentity(url) {
  const {chromium}=require('playwright');
  const browser=await chromium.launch({executablePath:process.env.IRON_BROWSER_EXECUTABLE});
  const errors=[];
  try {
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',entry=>{if(entry.type()==='error'||entry.text().includes('GL_INVALID'))errors.push(entry.text());});
    await page.goto(new URL('tools/vfx-lab.html',url).href);
    await page.waitForFunction(()=>ASSETS.unit('alteon')&&ASSETS.unit('crawler'));
    const metrics=await page.evaluate(async()=>{
      const chooser=document.querySelector('#animation'), scrub=document.querySelector('#scrub');
      const stage=document.querySelector('#preview');
      const sample=Object.assign(document.createElement('canvas'),{width:320,height:180});
      const image=sample.getContext('2d',{willReadFrequently:true});
      const snap=()=>{
        image.drawImage(stage,0,0,320,180);
        return image.getImageData(0,0,320,180).data;
      };
      function coverage(before,after) {
        const hue=Array(8).fill(0), value=Array(5).fill(0);
        let count=0,x=0,y=0,max=0;
        for(let i=0;i<before.length;i+=4) {
          const change=Math.max(Math.abs(before[i]-after[i]),Math.abs(before[i+1]-after[i+1]),Math.abs(before[i+2]-after[i+2]));
          if(change<28) continue;
          const r=after[i],g=after[i+1],b=after[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b),chroma=hi-lo;
          x+=(i/4)%320; y+=Math.floor(i/1280); count++; max=Math.max(max,hi);
          value[Math.min(4,Math.floor(hi/52))]++;
          if (chroma<18) { hue[7]++; continue; }
          const angle=hi===r?(g-b)/chroma:hi===g?2+(b-r)/chroma:4+(r-g)/chroma;
          hue[Math.floor(((angle+6)%6)*7/6)]++;
        }
        return {area:count/57600,x:x/Math.max(1,count)/320,y:y/Math.max(1,count)/180,max,
          hue:hue.map(n=>n/Math.max(1,count)),value:value.map(n=>n/Math.max(1,count))};
      }
      const result={};
      for(const option of chooser.options) {
        chooser.value=option.value; chooser.dispatchEvent(new Event('change'));
        if (option.value==='kaiser-inferno') await ASSETS.loadPreviewUnit('kaiser','../');
        const p=JSON.parse(document.querySelector('#config').value);
        const seq=BATTLE_DIRECTOR.compile(p,{finisher:p.heavy});
        const frames=[];
        const final=(t)=>{
          scrub.value=Math.round(t);
          draw({sceneOnly:true});const before=snap();
          draw(); const energy=BATTLE_VFX.measureEnergy();
          return {...coverage(before,snap()),energy};
        };
        for(const t of [p.charge*.75,seq.release+p.travel*.54,seq.contact+32,seq.contact+110,seq.contact+p.impact*.59]) {
          frames.push(final(t));
        }
        const bloom=document.querySelector('#bloom');
        scrub.value=Math.round(seq.contact+58);
        draw();const withBloom=snap();
        bloom.checked=false;draw();const withoutBloom=snap();
        let bloomChanged=0;
        for(let i=0;i<withBloom.length;i+=4) {
          if(Math.max(withBloom[i]-withoutBloom[i],withBloom[i+1]-withoutBloom[i+1],withBloom[i+2]-withoutBloom[i+2])>=10) bloomChanged++;
        }
        bloom.checked=true;
        result[option.value]={frames,bloomChanged:bloomChanged/57600};
      }
      return result;
    });
    assert.deepEqual(errors,[]);
    const showcase=['punch','beam','plasma','slash','kaiser-inferno'];
    console.log(JSON.stringify(Object.fromEntries([...showcase,'rifle','vulcan','drill','lightning'].map(k=>[k,{
      impact:metrics[k].frames[2].energy,peakWidth:metrics[k].frames[3].energy.width,
      bloomChanged:metrics[k].bloomChanged
    }])),null,2));
    for(const [key,{frames}] of Object.entries(metrics)) {
      assert(frames[2].energy && frames[2].area>.00025,key+' has a measurable rendered impact');
    }
    for(const k of showcase) {
      const {energy}=metrics[k].frames[2];
      // A small hot core inside a coloured body (review 2 §C): the HDR core is present
      // but stays a minority of the lit effect, so bodies keep their damage-type colour.
      const coreShare=energy.hot/Math.max(1e-6,energy.area);
      assert(energy.hot>=.002,k+' HDR core present '+energy.hot);
      assert(coreShare<=(k==='kaiser-inferno'?.5:.35),k+' HDR core share '+coreShare.toFixed(3));
      assert(energy.width>=.15&&energy.width<=(k==='kaiser-inferno'?.70:.35),k+' impact width '+energy.width);
      assert(metrics[k].bloomChanged>.005,k+' bloom comparison '+metrics[k].bloomChanged);
    }
    for (const name of ['rifle','vulcan','drill','lightning']) {
      const width=metrics[name].frames[3].energy.width;
      assert(width>=.08&&width<=.12,name+' light impact width '+width);
    }
    // Peak hue and value distributions separate hits with a shared type.
    const visibleDistance=(a,b)=>Math.abs(a.area-b.area)*16+Math.hypot(a.x-b.x,a.y-b.y)*1.9
      +a.hue.reduce((sum,v,i)=>sum+Math.abs(v-b.hue[i]),0)*.22
      +a.value.reduce((sum,v,i)=>sum+Math.abs(v-b.value[i]),0)*.24;
    for(const [a,b] of [['rifle','vulcan'],['rifle','drill'],['drill','lightning'],['punch','plasma'],['beam','slash']]) {
      const distance=metrics[a].frames.reduce((sum,frame,i)=>sum+visibleDistance(frame,metrics[b].frames[i]),0)/5;
      assert(distance>.025,a+' and '+b+' rendered distance '+distance);
    }
    console.log('PASS: rendered VFX area, centres, hue and value across '+Object.keys(metrics).length+' sequences');
  } finally {
    await browser.close();
  }
}
if (process.argv.includes('--rendered')) {
  const url=process.argv[process.argv.indexOf('--rendered')+1];
  assert(url,'Pass the served game root after --rendered');
  renderedIdentity(url).catch(error=>{console.error(error);process.exitCode=1;});
}
