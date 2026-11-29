const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const source = file => fs.readFileSync(path.join(root,file),'utf8');
const c = vm.createContext({console});
for(const file of ['js/render/spectacle.js','js/render/battle-vfx.js']) vm.runInContext(source(file),c);
const {SPECTACLE,BATTLE_VFX} = vm.runInContext('({SPECTACLE,BATTLE_VFX})',c);

function geometryChecks() {
  const fingerprints = new Set();
  let layouts=0, maxMeshes=0;
  for(const kind of SPECTACLE.kinds) {
    const profile=SPECTACLE.profile(kind,{name:kind,pow:5200,big:true});
    const forms={};
    for(const phase of ['charge','hold','travel','impact']) {
      for(const progress of [.03,.18,.42,.7,.95]){
        const mesh=[];
        BATTLE_VFX.layout((...args)=>mesh.push(args),phase,profile,progress,310,310,930,348,560);
        assert(mesh.length>0,kind+' '+phase+' produces 3D geometry');
        assert(mesh.length<=BATTLE_VFX.diagnostics().limit);
        for(const item of mesh) {
          assert(item.slice(1,9).every(Number.isFinite),kind+' '+phase+' placement is finite');
          assert(item.slice(4,7).every(v=>v>=0));
          assert(Number.isFinite(item[10]) && Number.isFinite(item[11]));
        }
        if(progress===.42) forms[phase]=mesh.map(item=>item[0]).join(',');
        maxMeshes=Math.max(maxMeshes,mesh.length);
        layouts++;
      }
    }
    fingerprints.add(Object.values(forms).join('|'));
  }
  assert.equal(fingerprints.size,SPECTACLE.kinds.length,'Each weapon role should have a distinct shape sequence');
  BATTLE_VFX.begin(false,0,0,1);
  assert.equal(BATTLE_VFX.queue('charge',SPECTACLE.profile('beam'),.5,[2,6],[700,340]),false);
  return {families:SPECTACLE.kinds.length,layouts,uniqueShapeSequences:fingerprints.size,maxMeshes};
}

// Optional isolated WebGL integration check. It compiles the vendored
// renderer and samples numeric output. It never opens or drives game UI.
async function webglCheck() {
  const {chromium}=require('playwright');
  const browser=await chromium.launch({executablePath:process.env.IRON_BROWSER_EXECUTABLE});
  try {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',message=>{
      if(message.type()==='error'||message.text().includes('GL_INVALID')) errors.push(message.text());
    });
    for(const file of ['vendor/three/three.min.js','js/render/spectacle.js','js/render/battle-vfx.js'])
      await page.addScriptTag({content:source(file)});
    const result=await page.evaluate(()=>{
      const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
      const base=make(1280,720), page=base.getContext('2d');
      page.fillStyle='#293c57'; page.fillRect(0,0,1280,720);
      const relief=make(180,260), mask=relief.getContext('2d');
      mask.fillStyle='#b7bdc5'; mask.fillRect(16,8,148,222);
      page.drawImage(relief,860,170);
      const actor={visible:true,alpha:1,x:950,y:330,ox:0,oy:0,
        depthInk:{frame:relief,width:180,height:260,centerY:-30,flip:1}};
      const resized=make(96,128);
      resized.getContext('2d').drawImage(relief,0,0,96,128);
      const sample=make(64,36), px=sample.getContext('2d',{willReadFrequently:true});
      const basePixels=()=>{
        px.drawImage(base,0,0,64,36);
        return px.getImageData(0,0,64,36).data;
      };
      const before=basePixels(), signal={};
      for(const key of ['beam','railgun','missile','slash','gravity','shieldburst','plasma','spirit','compactMissile']) {
        const compact=key==='compactMissile', kind=compact?'missile':key;
        actor.depthInk.frame=compact||key==='railgun'?resized:relief;
        const spec=SPECTACLE.profile(kind,{name:kind,pow:5300,big:true});
        BATTLE_VFX.begin(true,0,0,1,{compact,reduced:compact,bloom:!compact});
        const stage=kind==='shieldburst'||kind==='gravity'?'impact':'travel';
        const start=stage==='impact'?[930,335]:[314,330], end=stage==='impact'?[310,330]:[936,335];
        if(!BATTLE_VFX.queue(stage,spec,.37,start,end,560)) throw Error('Missing WebGL2/HDR support');
        const canvas=BATTLE_VFX.render(base,{R:actor});
        if(!canvas) throw Error('Combat pass returned no canvas');
        px.drawImage(canvas,0,0,64,36);
        const after=px.getImageData(0,0,64,36).data;
        let changed=0, visible=0;
        for(let i=0;i<after.length;i+=4){
          if(Math.max(Math.abs(before[i]-after[i]),Math.abs(before[i+1]-after[i+1]),Math.abs(before[i+2]-after[i+2]))>=12) changed++;
          if(after[i]+after[i+1]+after[i+2]>100) visible++;
        }
        signal[key]={changed,visible,...BATTLE_VFX.diagnostics()};
      }
      return signal;
    });
    assert.deepEqual(errors,[]);
    for(const [name,signal] of Object.entries(result)){
      const compact=name==='compactMissile';
      assert(signal.hardware && signal.actors===1 && signal.floor,name+' ran the depth and geometry passes');
      assert.equal(signal.bloom,compact?0:3);
      assert(signal.geometry<=signal.limit && signal.calls<=signal.geometry+5,name+' stayed within its draw budget');
      assert(signal.changed>6 && signal.changed<1200,name+' produced bounded changed pixels');
      assert(signal.visible>1800,name+' preserved the painted stage');
    }
    return result;
  } finally { await browser.close(); }
}

(async()=>{
  const geometry=geometryChecks();
  const webgl=process.argv.includes('--webgl') ? await webglCheck() : null;
  console.log(JSON.stringify({status:'passed',geometry,webgl},null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
