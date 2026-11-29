'use strict';
const el = id=>document.getElementById(id);
const canvas = el('preview'), ctx = canvas.getContext('2d');
const config = el('config'), scrub = el('scrub');
let active, sequence, started = null, frame = 0;
const images = new Map(), requests = new Set();
const previewWidth=canvas.width, previewHeight=canvas.height, ground=560;

function image(path) {
  if (!images.has(path)) {
    images.set(path,null);
    ASSETS.loadImage(path,'../').then(art=>{images.set(path,art);draw();});
  }
  return images.get(path);
}
function drawFrame(id,x,y,dir,phase,tilt=0) {
  const art = ASSETS.unit(id);
  if (!art) {
    if (!requests.has(id)) {
      requests.add(id);
      ASSETS.loadPreviewUnit(id,'../').then(draw).catch(error=>{el('notice').value=error.message;});
    }
    return;
  }
  const pose = art.frames[phase] || art.frames[0], scale = Math.min(430 / art.w,282 / (art.h*art.ground));
  const w = pose.width*scale, h = pose.height*scale, flip=art.meta?.facesLeft ? -dir : dir;
  ctx.save();
  ctx.fillStyle='#01092180'; ctx.beginPath(); ctx.ellipse(x,ground+2,w*.34,10,0,0,7); ctx.fill();
  ctx.translate(x,y); ctx.rotate(tilt); ctx.scale(flip,1);
  ctx.drawImage(pose,-w/2,-h*art.ground,w,h); ctx.restore();
  const muzzle=art.meta?.anchors?.muzzle;
  const socket=muzzle
    ? [x+(muzzle[0]-.5)*w*flip,y+(muzzle[1]-art.ground)*h]
    : [x+dir*w*.32,y-h*art.ground*.56];
  return {x,y,ox:0,oy:0,visible:true,alpha:1,socket,
    depthInk:{frame:pose,width:w,height:h,centerY:h*(.5-art.ground),flip,tilt}};
}
function draw() {
  if (!active) return;
  const time = Number(scrub.value), bg = image('assets/battle/'+el('backdrop').value);
  const opts={low:el('low').checked,still:el('motion').checked,ground:el('backdrop').value==='space'?undefined:ground+4};
  const shot=sequence.evaluateAt(time), left=330, right=950;
  const [focus,lift,zoom]=shot.camera;
  const [longitudinal,vertical,approach]=shot.actor;
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  const lens=opts.still ? 1 : zoom;
  const midX=previewWidth*.5, midY=previewHeight*.5;
  const marginX=(lens-1)*midX, marginY=(lens-1)*midY;
  const panX=clamp((midX-left-(right-left)*focus)*lens,-marginX,marginX);
  const panY=clamp(-lift*lens,-marginY,marginY);
  const attackX=left+(opts.still ? 0 : longitudinal+approach*(right-left));
  const attackY=ground+(opts.still ? 0 : vertical);
  const reaction={x:0,y:0,tilt:0};
  if (!opts.still && time>=sequence.contact) {
    BATTLE_DIRECTOR.reactionAt(sequence.design.reaction,time-sequence.contact,1,reaction);
  }
  BATTLE_VFX.begin(!opts.low,panX,panY,lens,
    {reduced:opts.still,bloom:el('bloom').checked,compact:innerWidth<760});
  ctx.save();
  ctx.translate(midX+panX,midY+panY); ctx.scale(lens,lens); ctx.translate(-midX,-midY);
  ctx.fillStyle='#0a1425'; ctx.fillRect(0,0,previewWidth,previewHeight);
  if (bg) ctx.drawImage(bg,0,0,previewWidth,previewHeight);
  ctx.fillStyle='#08122430'; ctx.fillRect(0,0,previewWidth,previewHeight);
  const L=drawFrame(el('actor').value,attackX,attackY,1,time>=sequence.release && time<sequence.duration ? 2 : time<active.charge ? 1 : 0);
  const R=drawFrame(el('target').value,right+reaction.x,ground+reaction.y,-1,time>=sequence.contact && time<sequence.duration ? 3 : 0,reaction.tilt);
  const source=L?.socket || [attackX+66,attackY-151], target=[right,ground-153];
  const fire=(phase,k,from,to,floor,flash=false)=>{
    if (k>=1 || BATTLE_VFX.queue(phase,active,k,from,to,floor,flash) || phase==='hold') return;
    SPECTACLE.paint(ctx,active,phase,k,...from,...to,opts);
  };
  if (time<active.charge) {
    fire('charge',time/active.charge,source,target);
  } else if (time<sequence.release) {
    fire('hold',(time-active.charge)/(sequence.release-active.charge),source,target);
  } else {
    const strike=sequence.strikes.find(step=>time>=step.at && time<step.contact);
    if (strike) {
      fire('travel',(time-strike.at)/strike.travel,source,target,opts.ground);
    } else if (time>=sequence.contact) {
      fire('impact',(time-sequence.contact)/active.impact,target,source,opts.ground,active.heavy||active.family==='knuckle');
    }
  }
  ctx.restore();
  const composite=BATTLE_VFX.render(canvas,{L,R});
  if (composite) ctx.drawImage(composite,0,0);
  if (!opts.still && shot.holdMix) {
    ctx.fillStyle=`rgba(7,10,26,${shot.holdMix})`; ctx.fillRect(0,0,previewWidth,previewHeight);
  }
  el('clock').value=(shot.beat==='result'&&time<sequence.contact+active.impact?'aftermath':shot.beat)+' · '+time+' ms';
}

function update() {
  try {
    const value=JSON.parse(config.value);
    if (!SPECTACLE.valid(value)) throw Error('Invalid effect family, timing, count or power.');
    active=value;
    sequence=BATTLE_DIRECTOR.compile(active,{finisher:active.heavy});
    scrub.max=Math.ceil(Math.max(sequence.duration,sequence.contact+active.impact));
    el('notice').value='';
    draw();
  } catch (error) { el('notice').value=error.message; }
}
function profile() {
  const name=el('animation').value, finisher=name==='kaiser-inferno';
  if (finisher) el('actor').value='kaiser';
  config.value=JSON.stringify(SPECTACLE.profile(finisher?'megabeam':name,finisher
    ? {name:'Final Kaiser Inferno',type:'PLAS',finisher:true,pow:6500}
    : {pow:Number(el('tier').value)}),null,2);
  update();
}
function stop() {
  cancelAnimationFrame(frame); started=null; el('play').textContent='Play';
}
function tick(now) {
  started ??= now-Number(scrub.value);
  const length=Number(scrub.max), next=now-started;
  scrub.value=Math.min(length,Math.round(next)); draw();
  if (next>=length) {
    if (!el('loop').checked) { stop(); return; }
    started=now;
  }
  frame=requestAnimationFrame(tick);
}
for (const kind of SPECTACLE.kinds) el('animation').append(new Option(kind,kind));
el('animation').append(new Option('Final Kaiser Inferno (climax)','kaiser-inferno'));
el('animation').value='gravity';
el('animation').onchange=el('tier').onchange=profile;
for (const id of ['actor','target','backdrop','low','motion','bloom']) el(id).onchange=draw;
for (const select of [el('actor'),el('target')]) {
  for (const option of select.options) {
    const id = option.value;
    option.value = id;
    option.textContent = MECHS[id]?.name || id;
  }
}
scrub.oninput=()=>{stop();draw();};
config.oninput=update;
el('play').onclick=()=>{
  if (started!==null) { stop(); return; }
  if (scrub.value===scrub.max) scrub.value=0;
  el('play').textContent='Pause'; started=performance.now()-Number(scrub.value);
  frame=requestAnimationFrame(tick);
};
el('strip').onclick=()=>{
  stop();
  const before=scrub.value;
  const strip=document.createElement('canvas');
  const tileWidth=320, tileHeight=202, count=12;
  strip.width=tileWidth*4; strip.height=tileHeight*3;
  const output=strip.getContext('2d');
  output.fillStyle='#091322'; output.fillRect(0,0,strip.width,strip.height);
  output.font='12px system-ui'; output.fillStyle='#edf6ff';
  for (let i=0;i<count;i++) {
    scrub.value=Math.round(Number(scrub.max)*i/(count-1));
    draw();
    const x=(i%4)*tileWidth, y=Math.floor(i/4)*tileHeight;
    output.drawImage(canvas,x,y,tileWidth,180);
    output.fillText(el('clock').value,x+8,y+195);
  }
  scrub.value=before; draw();
  strip.toBlob(blob=>{ if (blob) download(blob,el('animation').value+'-choreography.png'); });
};
function download(blob,name) {
  const url=URL.createObjectURL(blob);
  const file=document.createElement('a'); file.href=url; file.download=name; file.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
el('export').onclick=()=>{
  let value;
  try { value=JSON.parse(config.value); } catch { return; }
  if (!SPECTACLE.valid(value)) return;
  download(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}),el('animation').value+'.json');
};
profile();
