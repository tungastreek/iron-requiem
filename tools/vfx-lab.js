'use strict';
const el = id=>document.getElementById(id);
const canvas = el('preview'), ctx = canvas.getContext('2d');
const config = el('config'), scrub = el('scrub');
let active, sequence, started = null, frame = 0;
const images = new Map(), requests = new Set();

function image(path) {
  if (!images.has(path)) {
    const art = new Image();
    art.onload = draw;
    art.src = path;
    images.set(path,art);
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
  const pose = art.frames[phase] || art.frames[0], scale = Math.min(335 / art.w,223 / (art.h*art.ground));
  const w = pose.width*scale, h = pose.height*scale;
  ctx.save();
  ctx.fillStyle='#01092180'; ctx.beginPath(); ctx.ellipse(x,452,w*.34,10,0,0,7); ctx.fill();
  ctx.translate(x,y); ctx.rotate(tilt); ctx.scale(art.meta?.facesLeft ? -dir : dir,1);
  ctx.drawImage(pose,-w/2,-h*art.ground,w,h); ctx.restore();
}
function draw() {
  if (!active) return;
  const time = Number(scrub.value), bg = image('../assets/battle/'+el('backdrop').value+'.png');
  const opts={low:el('low').checked,still:el('motion').checked,ground:el('backdrop').value==='space'?undefined:453};
  const shot=sequence.evaluateAt(time), left=255, right=745;
  const [focus,lift,zoom]=shot.camera;
  const [longitudinal,vertical,approach]=shot.actor;
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  const lens=opts.still ? 1 : zoom;
  const marginX=(lens-1)*500, marginY=(lens-1)*270;
  const panX=clamp((500-left-(right-left)*focus)*lens,-marginX,marginX);
  const panY=clamp(-lift*lens,-marginY,marginY);
  const attackX=left+(opts.still ? 0 : longitudinal*.78+approach*(right-left));
  const attackY=450+(opts.still ? 0 : vertical*.75);
  const reaction={x:0,y:0,tilt:0};
  if (!opts.still && time>=sequence.contact) {
    BATTLE_DIRECTOR.reactionAt(sequence.design.reaction,time-sequence.contact,1,reaction);
  }
  ctx.save();
  ctx.translate(500+panX,270+panY); ctx.scale(lens,lens); ctx.translate(-500,-270);
  ctx.fillStyle='#0a1425'; ctx.fillRect(0,0,1000,540);
  if (bg.complete && bg.naturalWidth) ctx.drawImage(bg,0,0,1000,540);
  ctx.fillStyle='#08122430'; ctx.fillRect(0,0,1000,540);
  drawFrame(el('actor').value,attackX,attackY,1,time>=sequence.release && time<sequence.duration ? 2 : 0);
  drawFrame(el('target').value,right+reaction.x*.78,450+reaction.y*.75,-1,time>=sequence.contact && time<sequence.duration ? 3 : 0,reaction.tilt);
  if (time<active.charge) {
    SPECTACLE.paint(ctx,active,'charge',time/active.charge,316,340,720,340,opts);
  } else {
    const strike=sequence.strikes.find(step=>time>=step.at && time<step.contact);
    if (strike) {
      SPECTACLE.paint(ctx,active,'travel',(time-strike.at)/strike.travel,316,340,720,340,opts);
    } else if (time>=sequence.contact) {
      SPECTACLE.paint(ctx,active,'impact',Math.min(1,(time-sequence.contact)/active.impact),720,340,316,340,opts);
    }
  }
  ctx.restore();
  if (!opts.still && shot.holdMix) {
    ctx.fillStyle=`rgba(7,10,26,${shot.holdMix})`; ctx.fillRect(0,0,1000,540);
  }
  el('clock').value=shot.beat+' · '+time+' ms';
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
  config.value=JSON.stringify(SPECTACLE.profile(el('animation').value,{pow:Number(el('tier').value)}),null,2);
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
el('animation').value='gravity';
el('animation').onchange=el('tier').onchange=profile;
for (const id of ['actor','target','backdrop','low','motion']) el(id).onchange=draw;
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
  const tileWidth=320, tileHeight=194, count=12;
  strip.width=tileWidth*4; strip.height=tileHeight*3;
  const output=strip.getContext('2d');
  output.fillStyle='#091322'; output.fillRect(0,0,strip.width,strip.height);
  output.font='12px system-ui'; output.fillStyle='#edf6ff';
  for (let i=0;i<count;i++) {
    scrub.value=Math.round(Number(scrub.max)*i/(count-1));
    draw();
    const x=(i%4)*tileWidth, y=Math.floor(i/4)*tileHeight;
    output.drawImage(canvas,x,y,tileWidth,173);
    output.fillText(el('clock').value,x+8,y+187);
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
