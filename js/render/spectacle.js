// Deterministic cel effects. All coordinates are battle pixels and the same
// three stages can be scrubbed in the lab without advancing the battle clock.
'use strict';
const SPECTACLE = (() => {
  const PAPER = '#f0f9ff', INK = '#111727', RUST = '#ff7249';
  const specs = {
    rifle:       ['bolt',        210, 205,  600,  8, 'aim'],
    vulcan:      ['repeat',      160, 185,  510,  9, 'aim'],
    cannon:      ['shell',       330, 320, 1030, 16, 'aim'],
    missile:     ['salvo',       330, 560, 1050, 14, 'chest'],
    beam:        ['beam',        460, 210,  820, 10, 'aim'],
    megabeam:    ['lance',       690, 270, 1150, 14, 'chest'],
    slash:       ['edge',        220, 240,  740,  7, 'raise'],
    multislash:  ['crosscut',    190, 185,  860, 11, 'raise'],
    punch:       ['knuckle',     280, 360,  850, 13, 'punch'],
    drill:       ['auger',       250, 240,  900, 12, 'punch'],
    funnel:      ['drone',       295, 495, 1000,  9, 'chest'],
    plasma:      ['plasma',      430, 315, 1100, 11, 'aim'],
    gravity:     ['singularity', 510, 320, 1150, 13, 'raise'],
    spirit:      ['chorus',      530, 355, 1080, 11, 'raise'],
    breath:      ['breath',      325, 400,  920, 12, 'raise'],
    railgun:     ['rail',        610, 120,  900, 12, 'aim'],
    lightning:   ['fork',        370, 190,  730, 10, 'raise'],
    harpoon:     ['tether',      280, 325,  820,  9, 'aim'],
    sonar:       ['scan',        320, 285,  780,  7, 'chest'],
    shieldburst: ['shield',      370, 330,  900, 10, 'guard'],
    spores:      ['bloom',       365, 440, 1050, 13, 'chest'],
    nullring:    ['null',        470, 355, 1060, 11, 'raise'],
    wave:        ['crest',       280, 335,  840,  9, 'raise'],
  };
  const names = {
    bolt:'Pulse bolt', repeat:'Rotary spray', shell:'Siege shell', salvo:'Missile salvo',
    beam:'Ion beam', lance:'Capital lance', edge:'Blade arc', crosscut:'Crosscut',
    knuckle:'Rocket knuckle', auger:'Contact drill', drone:'Drone strike', plasma:'Plasma furnace',
    singularity:'Gravity well', chorus:'Resonance pillars', breath:'Thermal breath', rail:'Rail penetrator',
    fork:'Electrical discharge', tether:'Harpoon tether', scan:'Sonar sweep', shield:'Shield facets',
    bloom:'Spore bloom', null:'Null field', crest:'Pressure front',
  };
  const inks = {
    bolt:'#ed9a43', repeat:'#ffe19a', shell:'#e89549', salvo:'#fa674a', beam:'#6ce5df',
    lance:'#76ece5', edge:'#99c9d8', crosscut:'#e7bafb', knuckle:'#f8ac57', auger:'#f79c59',
    drone:'#a9cfe4', plasma:'#ff7645', singularity:'#ad90ec', chorus:'#b3efbb', breath:'#fc8058',
    rail:'#eed3a2', fork:'#fce17b', tether:'#d4d5cb', scan:'#84dccf', shield:'#a0c8ef',
    bloom:'#cce490', null:'#c0b2e2', crest:'#e5bca5',
  };
  const typePalette = {
    KIN:['#2a1c0e','#ffb347','#fff4d6'],
    BEAM:['#04263a','#2fd9ff','#eaffff'],
    PLAS:['#3a0a00','#ff5a1f','#fff1b0'],
    BLADE:['#151a2e','#9fb4ff','#ffffff'],
    EXPL:['#2b1100','#ffcc33','#fffbe6'],
    GRAV:['#12002a','#9b5cff','#f1e6ff'],
    SPIR:['#00261a','#4dffa6','#f0fff7'],
    VOID:['#000000','#3b0f4f','#ff4dd2'],
  };
  const familyType = {
    bolt:'KIN',repeat:'KIN',shell:'EXPL',salvo:'EXPL',beam:'BEAM',lance:'BEAM',
    edge:'BLADE',crosscut:'BLADE',knuckle:'KIN',auger:'KIN',drone:'BEAM',
    plasma:'PLAS',singularity:'GRAV',chorus:'SPIR',breath:'PLAS',rail:'KIN',
    fork:'BEAM',tether:'KIN',scan:'BEAM',shield:'KIN',null:'VOID',crest:'GRAV',
  };
  const knownFamilies = new Set(Object.keys(names));
  const dashFamilies = new Set(['edge','crosscut','knuckle','auger']);
  const railFamilies = new Set(['beam','lance','rail','fork','scan','null']);
  const clamp = k => Math.max(0, Math.min(1, k));
  const out = k => 1-(1-clamp(k))**3;
  const hash = value => {
    let seed = 0;
    for (let i=0; i<value.length; i++) seed = (seed*31+value.charCodeAt(i)) >>> 0;
    return seed;
  };
  function profile(kind, weapon={}) {
    const [family,charge,travel,impact,count,pose] = specs[kind] || specs.rifle;
    const seed = hash(weapon.name || kind || 'rifle');
    const mass = weapon.combo || weapon.finisher || weapon.big ? 1.25 : weapon.pow >= 4200 ? 1.12 : weapon.pow >= 2600 ? 1 : .77;
    const [rim, ink, core] = typePalette[family === 'null' ? 'VOID' : weapon.type || familyType[family]] || [INK, inks[family], PAPER];
    const burst = family==='repeat' ? 6 : family==='salvo' ? (weapon.big ? 8 : 5)
      : family==='crosscut' ? 3 : family==='bolt' ? (weapon.type==='BEAM' ? 2 : 3) : 1;
    // Beat timing (ir-battle-director): windup + telegraph 480–1100 ms, hold 90–160,
    // dash 230–320, projectile 260–600, beam sustain 360–650, long impact tails.
    const special = mass>=1.2;
    const span = (v,lo,hi) => Math.round(Math.max(lo,Math.min(hi,v)));
    const paced = {
      charge: special ? span(charge*1.8,850,1250) : span(charge*1.35,480,950),
      travel: dashFamilies.has(family) ? span(travel,230,320)
        : railFamilies.has(family) ? span(travel*1.6,360,650) : span(travel*1.25,260,600),
      impact: weapon.finisher ? 1600 : span(impact*1.15,1100,1500),
      hold: special ? 160 : family==='rail' ? 130 : 90,
    };
    return {
      family, label:names[family], charge:paced.charge, travel:paced.travel, impact:paced.impact, count, power:mass, pose, rim, ink, core,
      seed, burst, heavy:special, energy:weapon.type==='BEAM', type:weapon.type, finisher:!!weapon.finisher, combo:!!weapon.combo,
      melee:['edge','crosscut','auger'].includes(family), hold:paced.hold,
    };
  }
  function valid(spec) {
    return !!spec && knownFamilies.has(spec.family) &&
      [spec.charge,spec.travel,spec.impact].every(t=>Number.isFinite(t)&&t>=50&&t<=2500) &&
      Number.isInteger(spec.count)&&spec.count>=1&&spec.count<=24 &&
      Number.isFinite(spec.power)&&spec.power>=.35&&spec.power<=1.8;
  }
  function path(c, ...points) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  }
  function form(c, ink, key, ...points) {
    path(c,...points); c.closePath(); c.fillStyle=ink; c.fill();
    if (key) { c.strokeStyle=key; c.stroke(); }
  }
  function stroke(c, ink, weight, ...points) {
    c.strokeStyle=ink; c.lineWidth=weight; path(c,...points); c.stroke();
  }
  function brackets(c,x,y,r,ink) {
    c.lineWidth=2;
    c.strokeStyle=ink;
    c.beginPath();
    for (let i=0;i<4;i++) {
      const dx = i&1 ? 1 : -1, dy = i&2 ? 1 : -1;
      c.moveTo(x+dx*r*.55,y+dy*r);
      c.lineTo(x+dx*r,y+dy*r);
      c.lineTo(x+dx*r,y+dy*r*.50);
    }
    c.stroke();
  }
  function diamond(c,x,y,a,b,ink,key) { form(c,ink,key,x-a,y,x,y-b,x+a,y,x,y+b); }
  function oval(c,x,y,a,b,angle,ink,key) {
    c.beginPath(); c.ellipse(x,y,Math.max(.01,a),Math.max(.01,b),angle,0,Math.PI*2);
    if (ink) { c.fillStyle=ink; c.fill(); }
    if (key) { c.strokeStyle=key; c.stroke(); }
  }
  const noise = (s,i) => ((Math.imul((s.seed||149)^(i*1723),1597334677)>>>3)%997)/997;
  function glint(c,x,y,r,ink) {
    form(c,ink,null,x-r,y,x-r*.12,y-r*.16,x,y-r*.64,x+r*.15,y-r*.14,
      x+r,y,x+r*.15,y+r*.14,x,y+r*.65,x-r*.15,y+r*.12);
  }
  function crescent(c,x,y,size,rot,ink) {
    c.save(); c.translate(x,y); c.rotate(rot); c.scale(size/100,size/100);
    c.beginPath(); c.moveTo(-112,25); c.quadraticCurveTo(25,-111,119,-55);
    c.quadraticCurveTo(24,-48,-29,13); c.quadraticCurveTo(-8,34,-112,25);
    c.fillStyle=INK; c.fill(); c.strokeStyle=PAPER; c.lineWidth=3; c.stroke();
    c.beginPath(); c.moveTo(-91,19); c.quadraticCurveTo(28,-96,105,-57);
    c.quadraticCurveTo(22,-58,-48,18); c.closePath(); c.fillStyle=ink; c.fill();
    c.restore();
  }
  function cable(c,span,sag,ink) {
    c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(span*.5,sag,span,0);
    c.strokeStyle=INK; c.lineWidth=8; c.stroke();
    c.strokeStyle=ink; c.lineWidth=3; c.stroke();
    c.setLineDash([6,5]); c.lineDashOffset=span*.1;
    c.strokeStyle=PAPER; c.lineWidth=1; c.stroke(); c.setLineDash([]);
  }
  function jet(c,x,y,len,w,ink) {
    form(c,INK,null,x-len,y,x-10,y-w-3,x+4,y,x-10,y+w+3);
    form(c,ink,null,x-len*.79,y,x-8,y-w,x+1,y,x-8,y+w);
    form(c,PAPER,null,x-len*.38,y,x-4,y-w*.42,x+2,y,x-4,y+w*.42);
  }
  function dust(c,span,y,k,ink,count,s) {
    // Plate-colored soot and hot chips travel on separate trajectories.
    for (let i=0;i<count;i++) {
      const a=noise(s,i+43), b=noise(s,i+225);
      const x=(a-.5)*span*(.27+out(k)), yy=y-k*(20+b*85);
      const r=(8+b*21)*(.45+k);
      c.globalAlpha=(1-k)*(.15+a*.14);
      oval(c,x,yy,r,r*.50,-.35,INK,null);
      c.globalAlpha=(1-k)*(.64+b*.25);
      form(c,i%4===0?PAPER:ink,null,x-2,yy+4,x+2,yy-6,x+7,yy-3);
    }
  }
  function charge(c,s,k,span,ink,still) {
    const power=s.power, n=out(k), fam=s.family;
    c.lineCap='square';
    c.globalAlpha=(still?.56:Math.sin(Math.PI*(.1+k*.78)))*.93;
    if (['rail','lance','beam','bolt','tether'].includes(fam)) {
      c.setLineDash([16,12]); stroke(c,ink,1.5,8,0,span,0); c.setLineDash([]);
      if (fam==='rail'||fam==='lance') {
        for (let i=0;i<4;i++) {
          const row=(28+i*15)*(1.7-n);
          stroke(c, i%2===0 ? PAPER : ink, 2.5, -row,-11,-row+13,-8,-row+20,0,-row+13,8,-row,11);
        }
      } else {
        brackets(c,span,0,(21-n*8)*power,ink);
        diamond(c,0,0,6+16*n,4+7*n,PAPER,INK);
      }
      return;
    }
    if (fam==='salvo'||fam==='shell'||fam==='repeat'||fam==='knuckle') {
      for (let i=0;i<(fam==='salvo'?5:fam==='repeat'?4:3);i++) {
        const y=(i-(fam==='salvo'?2:1.5))*13, len=16+25*n;
        stroke(c,i%2?PAPER:ink,3,8,y,len,y*.65);
      }
      if (fam==='shell'||fam==='knuckle') {
        c.setLineDash([10,10]); stroke(c,ink,1.8,4,n*4,span,0); c.setLineDash([]);
      }
      return;
    }
    if (s.melee) {
      if (fam==='auger') {
        for (let i=0;i<4;i++) stroke(c,i%2?PAPER:ink,3,4+i*14,-18+n*8,16+i*14,0,4+i*14,18-n*8);
      } else {
        crescent(c,-16,-9,(34+n*12)*power,-.95,ink);
        glint(c,18,-22,8+n*10,PAPER);
      }
      return;
    }
    if (fam==='singularity'||fam==='null') {
      c.save(); c.translate(span,0);
      const r=(56-26*n)*power;
      diamond(c,0,0,r*.59,r*.74,INK,ink);
      for (let i=0;i<5;i++) {
        const a=(i*1.26+k*.35);
        stroke(c,ink,2,Math.cos(a)*r*2,Math.sin(a)*r*1.4,Math.cos(a)*r*.84,Math.sin(a)*r*.8);
      }
      c.restore(); return;
    }
    if (fam==='chorus'||fam==='shield'||fam==='scan') {
      for (let i=0;i<3;i++) {
        const y=(i-1)*(22-n*5);
        stroke(c,ink,3,-11,y,0,y-9,13,y);
        stroke(c,PAPER,1.4,-7,y,0,y-5,8,y);
      }
      if (fam==='chorus') brackets(c,span,0,29-n*6,ink);
      if (fam==='shield') brackets(c,0,0,34+n*12,PAPER);
      return;
    }
    if (fam==='drone'||fam==='bloom'||fam==='breath'||fam==='crest') {
      for (let i=0;i<5;i++) {
        const y=(i-2)*(11+n*5), x=10+(i%3)*18;
        if (fam==='drone') diamond(c,x,y,8,4,PAPER,ink);
        else if (fam==='bloom') oval(c,x,y,5+4*n,2+3*n,y*.02,ink,INK);
        else stroke(c,i%2?PAPER:ink,3,0,0,x,y);
      }
      return;
    }
    for (let i=0;i<5;i++) {
      const a=i*1.27, r=(38-21*n)*power;
      stroke(c,i%2?PAPER:ink,2,Math.cos(a)*r*2,Math.sin(a)*r*2,Math.cos(a)*r,Math.sin(a)*r);
    }
    if (fam==='plasma') oval(c,0,0,11+n*13,9+n*8,.4,INK,ink);
    else glint(c,0,0,12+n*14,PAPER);
  }
  function travel(c,s,k,span,ink,still) {
    const p=s.power, fam=s.family, x=span*k, pulse=still ? 1 : .74+.26*Math.sin(k*Math.PI*9)**2;
    c.lineCap='round';
    if (fam==='rail'||fam==='beam'||fam==='lance') {
      const head=span*Math.min(1,k*(fam==='rail'?2.7:1.8));
      const w=(fam==='lance'?35:fam==='beam'?15:5)*p*pulse;
      form(c,INK,null,-6,-w*.73,head*.80,-w*.56,head+18,-w*.13,head+18,w*.13,head*.80,w*.56,-6,w*.73);
      form(c,ink,null,0,-w*.48,head*.82,-w*.34,head+18,0,head*.82,w*.34,0,w*.48);
      form(c,PAPER,null,0,-w*.18,head+7,-w*.06,head+18,0,head+7,w*.06,0,w*.18);
      for (let i=0;i<(fam==='rail'?7:5);i++) {
        const g=head*(i+.6)/7, offset=(i%2?1:-1)*(12+w*.56);
        stroke(c,ink,2,g-w,offset,g,offset*.37,g+w*.66,offset*.50);
      }
      return;
    }
    if (fam==='edge'||fam==='crosscut') {
      const angle=fam==='edge' ? -.33+k*.62 : -.75+(s.seed%5)*.34;
      crescent(c,x-12,-8,(38+k*54)*p,angle,ink);
      if (fam==='crosscut') crescent(c,x+4,13,(28+k*42)*p,-angle-.48,PAPER);
      return;
    }
    if (fam==='auger') {
      form(c,INK,PAPER,x-92*p,-22*p,x-92*p,22*p,x+31*p,0);
      for (let i=0;i<6;i++) {
        const f=(i+k*2)%6/6, yy=22*p*(1-f);
        stroke(c,i%2?ink:PAPER,3,x+f*111*p-87*p,-yy,x+f*111*p-52*p,yy*.68);
      }
      return;
    }
    if (fam==='knuckle') {
      jet(c,x-26,0,112*p,15*p,ink);
      form(c,INK,PAPER,x-29,-18*p,x+9,-22*p,x+27,-13*p,x+31,12*p,x+13,21*p,x-28,16*p);
      form(c,ink,null,x-25,-11*p,x-4,-13*p,x-9,9*p,x-25,12*p);
      for (let i=0;i<3;i++) stroke(c,PAPER,2,x+12+i*4,-11*p+i*2,x+14+i*4,9*p-i*2);
      return;
    }
    if (fam==='salvo') {
      const n=still?3:s.burst||5;
      for (let i=0;i<n;i++) {
        const f=Math.min(1,k*(1.21-i*.061)), arc=Math.sin(Math.PI*f), xx=span*f;
        const y=arc*(-42+i*17+(i%2?16:-18));
        for (let j=0;j<4;j++) {
          const t=Math.max(0,f-j*.033);
          c.globalAlpha=.27/(1+j*.38);
          oval(c,span*t-12,Math.sin(Math.PI*t)*(-42+i*17+(i%2?16:-18)),8+j*3,5+j*2,.15,INK,null);
        }
        c.globalAlpha=1; jet(c,xx,y,29,4,ink);
        form(c,PAPER,INK,xx-11,y-4,xx+8,y-4,xx+16,y,xx+8,y+4,xx-11,y+4);
      }
      return;
    }
    if (fam==='shell'||fam==='bolt'||fam==='repeat') {
      const shell=fam==='shell', multiple=fam==='repeat' ? 3 : 1;
      const y=shell?-54*Math.sin(k*Math.PI):0;
      for (let i=0;i<multiple;i++) {
        const px=x-i*18, py=y+(i-1)*(fam==='repeat'?7+13*k:0);
        jet(c,px,py,(shell?64:s.energy?44:31)*p,(shell?9:s.energy?6:3.4)*p,ink);
        if (shell) oval(c,px+3,py,10*p,6*p,.15,INK,PAPER);
        else if (s.energy) diamond(c,px,py,12,5,PAPER,ink);
      }
      return;
    }
    if (fam==='tether') {
      cable(c,x,38*Math.sin(k*Math.PI),ink);
      form(c,INK,PAPER,x+21,0,x-13,-11,x-5,0,x-13,11);
      return;
    }
    if (fam==='plasma') {
      const r=(16+11*k)*p;
      for (let i=0;i<3;i++) jet(c,x-i*11,-10+i*9,92-i*13,11*p,i===1?PAPER:ink);
      oval(c,x,0,r,r*.77,.17,ink,INK);
      oval(c,x+6,-4,r*.52,r*.41,.11,PAPER,null);
      return;
    }
    if (fam==='drone') {
      const n=still?3:5;
      for (let i=0;i<n;i++) {
        const t=clamp(k*1.34), pos=span*t-(i%2)*31*Math.sin(k*Math.PI);
        const y=Math.sin(k*Math.PI*.95)*(i-(n-1)/2)*54;
        jet(c,pos-5,y,38,3,ink); diamond(c,pos,y,12,5,INK,PAPER);
        if (k>.54) stroke(c,ink,3,pos,y,span+(i-n/2)*10,7*i-14);
      }
      return;
    }
    if (fam==='singularity'||fam==='null'||fam==='chorus') {
      c.save(); c.translate(span,0); const r=(45-12*k)*p;
      if (fam==='chorus') {
        for (let i=-2;i<=2;i++) {
          const y=-220+out(k)*220+Math.abs(i)*11;
          form(c,ink,INK,i*32-6,y-140,i*32+6,y-140,i*32+10,y,i*32,y+20,i*32-10,y);
        }
      } else {
        for (let i=0;i<6;i++) {
          const a=i*1.047+k*.33, q=r*(2.5-k);
          stroke(c,i%2?PAPER:ink,2,Math.cos(a)*q,Math.sin(a)*q,Math.cos(a)*r,Math.sin(a)*r);
        }
        if (fam==='singularity') oval(c,0,0,r,.65*r,.36,INK,ink);
        else diamond(c,0,0,r,1.2*r,INK,PAPER);
      }
      c.restore(); return;
    }
    if (fam==='fork') {
      for (let b=0;b<3;b++) {
        c.beginPath(); c.moveTo(0,0);
        const segment=Math.floor(k*7);
        for (let i=1;i<8;i++) c.lineTo(x*i/8,(noise(s,i+13*b+segment)-.5)*78*(b===0?.55:1));
        c.lineTo(x,0);
        c.strokeStyle=INK; c.lineWidth=9-b; c.stroke();
        c.strokeStyle=b===0?PAPER:ink; c.lineWidth=4-b; c.stroke();
      }
      return;
    }
    if (fam==='shield') {
      for (let i=-1;i<=1;i++) {
        const y=i*31, cx=x-(i%2?19:0);
        form(c,ink,INK,cx-18,y-13,cx+6,y-19,cx+21,y-4,cx+7,y+13,cx-17,y+12);
        stroke(c,PAPER,2,cx-12,y-10,cx+4,y-14,cx+16,y-3);
      }
      return;
    }
    if (fam==='bloom') {
      for (let i=0;i<(still?5:11);i++) {
        const f=noise(s,i), v=clamp(k*(.76+f*.4)), xx=span*v, yy=Math.sin(v*Math.PI)*((i-5)*15-47);
        oval(c,xx,yy,5+f*4,4+f*2,-f,ink,INK);
        stroke(c,PAPER,1.5,xx-2,yy-2,xx+2,yy-3);
      }
      return;
    }
    if (fam==='breath') {
      for (let i=0;i<6;i++) {
        const f=i/5, h=(f-.5)*(70+k*32)*p;
        c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(x*.48,h*.20,x,h);
        c.quadraticCurveTo(x*.6,h*.98,x*.18,h*.7); c.closePath();
        c.fillStyle=i%2?ink:RUST; c.fill(); c.strokeStyle=INK; c.lineWidth=2; c.stroke();
      }
      jet(c,x*.74,0,Math.max(15,x*.74),10*p,ink);
      return;
    }
    // The sonar travels as angular lines, while the pressure front rolls like
    // a wave. They stay distinct even when both are rendered in gray.
    for (let i=0;i<3;i++) {
      const xx=x-i*34, h=(32+24*k)*p;
      if (fam==='scan') {
        stroke(c,INK,9,xx-25,-h,xx+6,-h*.48,xx+6,h*.48,xx-25,h);
        stroke(c,i===0?PAPER:ink,3,xx-25,-h,xx+6,-h*.48,xx+6,h*.48,xx-25,h);
      } else {
        c.beginPath(); c.moveTo(xx-18,-h); c.bezierCurveTo(xx+32,-h*.6,xx-28,h*.4,xx+24,h);
        c.strokeStyle=INK; c.lineWidth=11; c.stroke(); c.strokeStyle=i===0?PAPER:ink; c.lineWidth=5; c.stroke();
      }
    }
  }
  function impact(c,s,k,ink,still,low) {
    const f=s.family, p=s.power, opening=out(k/.20), hold=(1-k)**1.35;
    const amplitude=(38+85*opening)*p, pulse=(still?.72:1)*Math.max(0,1-k/.18);
    c.globalAlpha=hold;
    c.lineWidth=2.5;
    if (f==='edge'||f==='crosscut') {
      crescent(c,0,-8,amplitude*.96,.60,ink);
      if (f==='crosscut') crescent(c,-5,14,amplitude*.88,-.97,PAPER);
      stroke(c,PAPER,2,-68*opening,51*opening,77*opening,-53*opening);
    } else if (f==='singularity'||f==='null') {
      const r=(34+31*Math.sin(k*Math.PI))*p*(1-.65*k);
      if (f==='null') {
        c.rotate(-.36+k*.56);
        form(c,INK,ink,-r,-r,r,-r,r+.24*r,0,r,r,-r,r,-r-.24*r,0);
        brackets(c,0,0,r*1.43,PAPER);
        stroke(c,PAPER,2,-r*1.45,0,r*1.45,0);
      } else {
        oval(c,0,0,r*1.48,r*.41,-.27,null,ink);
        oval(c,0,0,r,r*.83,0,INK,PAPER);
        oval(c,0,0,r*1.77,r*.40,.25,null,ink);
        for (let i=0;i<7;i++) {
          const a=i*.9+k*1.75,q=(amplitude*.94)*(1-k*.71);
          diamond(c,Math.cos(a)*q,Math.sin(a)*q*.66,8,2.9,ink,null);
        }
      }
    } else if (f==='chorus') {
      for (let i=-2;i<=2;i++) {
        const x=i*32*p,y=14+Math.abs(i)*8,h=(53+170*hold-Math.abs(i)*22)*p;
        form(c,ink,INK,x-10,y,x-3,y-h,x+6,y-h-13,x+14,y-3,x+3,y+13);
        stroke(c,PAPER,2,x+3,y-3,x+3,y-h+2);
      }
    } else if (f==='shield'||f==='scan') {
      for (let i=0;i<5;i++) {
        const x=(i-2)*27*opening,y=(i%2?22:-18)*p;
        if (f==='shield') form(c,i%2?PAPER:ink,INK,x-16,y-18,x+12,y-25,x+24,y,x+2,y+24,x-19,y+13);
        else brackets(c,x,y,13+opening*9,i%2?PAPER:ink);
      }
    } else if (f==='plasma'||f==='shell'||f==='salvo'||f==='breath') {
      const rows=f==='plasma'?7:5;
      for (let i=rows-1;i>=0;i--) {
        const r=amplitude*(.34+(i%4)*.13), x=(i-rows/2)*18*opening*p, y=-out(k)*34-(i%3)*11;
        c.beginPath(); c.moveTo(x-r,y+r*.30); c.lineTo(x-r*.73,y-r*.22);
        c.quadraticCurveTo(x-r*.27,y-r*1.0,x+r*.16,y-r*.64);
        c.quadraticCurveTo(x+r*.79,y-r*.76,x+r,y-r*.09); c.lineTo(x+r*.68,y+r*.44); c.closePath();
        c.fillStyle=i%2 && k<.23 ? ink : INK; c.fill();
        c.strokeStyle=i%2 || k>.37 ? RUST : PAPER; c.lineWidth=i%2?2:3.7; c.stroke();
      }
      if(k>.17) dust(c,222*p,22,k,ink,low||still?6:11,s);
    } else if (f==='bloom') {
      for (let i=0;i<(low||still?7:12);i++) {
        const a=i*2.4; const r=amplitude*(.22+noise(s,i)*.66), x=Math.cos(a)*r,y=Math.sin(a)*r*.78-k*30;
        oval(c,x,y,7+8*hold,4+5*hold,a,INK,ink);
        oval(c,x+1,y-2,3+2*hold,2+hold,a,ink,null);
        stroke(c,ink,1.6,x,y+2,x-5*Math.sin(a),y+12);
      }
    } else if (f==='rail'||f==='lance'||f==='beam'||f==='tether'||f==='bolt') {
      const w=(f==='lance'?42:f==='rail'?16:27)*p;
      form(c,INK,ink,-amplitude*1.25,0,-amplitude*.23,-w*.62,-3,-w*1.1,11,-w*.43,amplitude*.68,0,11,w*.45,-5,w,-amplitude*.25,w*.49);
      form(c,ink,null,-amplitude*.92,0,-8,-w*.65,9,-w*.25,amplitude*.56,0,8,w*.31,-6,w*.63);
      if (f==='tether') cable(c,-amplitude*1.5,22,ink);
      for (let i=0;i<4;i++) {
        const px=(i-1.5)*28*opening*p, y=(i%2?-1:1)*w*.86;
        stroke(c,i%2?PAPER:ink,2,px-16,y*1.7,px,y,px+10,y*.96);
      }
    } else if (f==='fork'||f==='drone'||f==='crest') {
      for (let i=0;i<5;i++) {
        const a=(i-2)*.65, x=Math.cos(a)*amplitude, y=Math.sin(a)*amplitude;
        const bend=(i%2?1:-1)*14;
        stroke(c,INK,10,0,0,x*.38,y*.47+bend,x*.57,y*.53-bend,x,y);
        stroke(c,i%2?ink:PAPER,3,0,0,x*.38,y*.47+bend,x*.57,y*.53-bend,x,y);
        if (f==='drone') diamond(c,x,y,9,5,INK,ink);
      }
    } else {
      const total=low||still ? Math.min(s.count,7) : s.count;
      for (let i=0;i<total;i++) {
        const a=(i*2.39996)+(s.seed%11)*.03, r=amplitude*(.55+noise(s,i)*.49);
        const x=Math.cos(a)*r, y=Math.sin(a)*r*.78, dx=-Math.sin(a)*(f==='auger'?10:5),dy=Math.cos(a)*7;
        form(c,i%3?ink:PAPER,INK,x,y,x*.33+dx,y*.28+dy,x*.64,y*.66,x*.33-dx,y*.28-dy);
      }
      if (f==='knuckle'||f==='auger') {
        c.globalAlpha=hold; c.setLineDash([27,8,7,9]);
        oval(c,0,0,18+amplitude*.27,amplitude*.63,0,null,PAPER); c.setLineDash([]);
      }
    }
    c.globalAlpha=pulse;
    glint(c,0,0,(f==='rail'?26:39)*p,PAPER);
  }
  function aftermath(c,s,k,heading,x,y,ink,still) {
    if (still||k<.08) return;
    // Stamp at the actual contact plane. Space lacks a ground plane.
    const a=Math.sin(k*Math.PI)*.27, r=(23+k*34)*s.power;
    c.globalAlpha=a;
    oval(c,x,y,r,6+k*4,0,INK,null);
    c.globalAlpha=a*.92;
    stroke(c,ink,1.6,x-heading*r*.76,y+4,x-heading*r*.27,y+1,
      x+heading*r*.36,y+4,x+heading*r*.84,y+1);
  }
  function paint(c,s,stage,k,x,y,dx,dy,options={}) {
    if (k>=1||k<0) return;
    const ink=options.color||s.ink||inks[s.family], still=!!options.still;
    const span=Math.hypot(dx-x,dy-y);
    c.save();
    if (stage==='impact'&&Number.isFinite(options.ground)&&options.ground>=y) {
      aftermath(c,s,k,dx<x?-1:1,x,options.ground,ink,still);
    }
    c.translate(x,y); c.rotate(Math.atan2(dy-y,dx-x)); c.lineJoin='round';
    if (stage==='charge') charge(c,s,k,span,ink,still);
    else if (stage==='travel') travel(c,s,k,span,ink,still);
    else impact(c,s,k,ink,still,options.low);
    c.restore();
  }
  return {kinds:Object.keys(specs), profile, valid, paint};
})();
