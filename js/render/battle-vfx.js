// Three.js combat layer. Uses real mesh depth and HDR light for the painted battle stage.
'use strict';
const BATTLE_VFX = (() => {
  const W = 1280, H = 720, DEPTH_W = 960, DEPTH_H = 540, POOL = 32, COMPACT_POOL = 16;
  const DARK = '#191625';
  const extent = (c,lo,hi) => Math.max(lo,Math.min(hi,c));
  const smooth = t => t*t*(3-2*t);
  const travelFamilies = new Set(['bolt','repeat','beam','lance','rail','tether','fork']);
  const dustyFamilies = new Set(['shell','salvo','plasma','knuckle','crest']);
  const actorKeys = ['L','R','S'];
  const impactShapes = {knuckle:1, beam:2, lance:2, edge:3, crosscut:3, plasma:4, bolt:6, repeat:6, auger:6, fork:6};
  const flareNames = ['none','crater','beam','cut','fire','inferno','strike','floor','orb','stitch','bore','voltage'];
  const flareModes = Object.fromEntries(flareNames.map((name,i)=>[name,i]));
  let gl, stage, camera, depthStage, composite, quadCamera, full, down, blur;
  let depth, hdr, bloomA, bloomB, base, shapes, meshes, proxies, floor, flow, probe, probeMaterial, probePixels;
  let failed = false, using = false, count = 0, optical = 0, shockX = .5, shockY = .5;
  let heat = 0, lens = 0, punch = 0, effectGround, reduced = false, compact = false, bloomEnabled = true;
  let bufferWidth = DEPTH_W, bufferHeight = DEPTH_H;
  const fluidShapes = new Set(['plasma','smoke','blade','vortex','wake','pillar','nozzle','slag','scorch']);
  let zoom = 1, shakeX = 0, shakeY = 0;
  let diagnostics = { geometry:0, actors:0, bloom:0 };

  // Deterministic stage description shared by the mesh renderer and logic tests.
  // Coordinates use battle pixels and a camera-facing depth axis.
  function layout(emit,phase,p,k,x,y,tx,ty,ground) {
    if (!Number.isFinite(k+x+y+tx+ty+p.power) || k<0 || k>=1 || p.power<=0) return;
    const family = p.family, tone = p.ink || '#b8def1', core = p.core || '#f0f9ff', mass = extent(p.power,.35,1.75);
    const dx = tx-x, dy = ty-y, angle = Math.atan2(-dy,dx);
    const length = Math.max(1,Math.hypot(dx,dy)), right = dx/length, up = -dy/length;
    const fade = 1-k, sprint = smooth(k), snap = 1-(1-k)**8;
    const scatter = i => ((i*313+(p.seed||0)%997+997)%997)/997;
    const ball = (mx,my,z,size,opacity=1,heat=2.3,ink=tone) =>
      emit('gem',mx,my,z,size,size,size,angle,k*5,ink,opacity,heat);
    const segment = (ax,ay,bx,by,width,z=35,heat=1.9,opacity=.95,ink=tone,endZ=z) => {
      const span = Math.hypot(bx-ax,by-ay), depthChange = endZ-z;
      emit('shaft',(ax+bx)*.5,(ay+by)*.5,(z+endZ)*.5,Math.hypot(span,depthChange),width,width,
        Math.atan2(ay-by,bx-ax),0,ink,opacity,heat,-Math.atan2(depthChange,span));
    };
    const glint = (mx,my,z,size,turn,opacity) =>
      emit('star',mx,my,z,size*.6,size*.6,12,turn,0,core,opacity*.85,2.3);
    const plume = (mx,my,z,size,opacity) =>
      emit('smoke',mx,my,z,size,size*.86,size,0,k*2,'#777381',opacity,0);
    const planeY = Number.isFinite(ground) ? ground : y+72;
    if (phase==='hold') {
      const dim = .34*(1-k);
      if (travelFamilies.has(family)) {
        segment(x,y,tx,ty,(family==='lance'?10:3)*mass,14,1.15,dim,tone,-10);
      } else {
        const size = (65-23*k)*mass;
        emit(family==='edge'||family==='crosscut'?'blade':'bracket',tx,ty,-12,size,size,size,angle,.32,tone,dim,1.35);
      }
      glint(x,y,39,15*mass,angle,dim+.04);
      return;
    }
    if (phase==='charge') {
      const charge = Math.sin(Math.PI*Math.min(.99,k*1.07)), large = p.heavy || family==='rail' || family==='singularity';
      const radius = (18+37*k)*mass;
      if (travelFamilies.has(family)) {
        const gates = large ? 3 : 2;
        for (let i=0;i<gates;i++) {
          const s = (22+i*14)*(1-.4*k)*mass;
          emit('bracket',x+right*(12+i*16),y-up*(12+i*16),19+i*8,
            s,s,s,angle,.65+i*.3,tone,charge*.78,1.55+i*.45);
        }
      } else {
        emit(family==='shield'?'dome':'shard',x,y,44,radius,radius,radius,angle,k*3,tone,charge*.75,1.75);
      }
      for (let i=0;i<(large ? 7 : 3);i++) {
        const a = scatter(i)*Math.PI*2 + k*2.7;
        const r = (1-k)**1.5*(39+78*scatter(i+11))*mass;
        emit('chip',x+Math.cos(a)*r,y+Math.sin(a)*r*.64,((i%3)-1)*36,
          6+5*k,2+4*k,4,a,k*3,tone,charge,1.65);
      }
      glint(x,y,38,9+radius*.39,angle,charge*.96);
      if (k>.62 && travelFamilies.has(family)) {
        const reveal = smooth((k-.62)/.38);
        segment(x,y,x+dx*reveal,y+dy*reveal,2.4*mass,13,1.2,reveal*.33,tone,-12);
      }
      return;
    }
    if (phase==='travel') {
      const lead = family==='rail' || family==='lance' || family==='beam' ? 1-(1-k)**3 : sprint;
      const px = x+dx*lead, py = y+dy*lead;
      if (family==='beam' || family==='lance' || family==='rail') {
        const width = (family==='lance'?18:family==='rail'?3.5:8)*mass;
        const tail = family==='rail' ? Math.max(0,lead-.56-k*.16) : 0;
        const ax=x+dx*tail, ay=y+dy*tail;
        const hold = 1-smooth(k);
        segment(ax,ay,px,py,width*2.9,16,1.44,.88*hold,tone,-15);
        segment(ax,ay,px,py,width,32,3.9,.98*hold,core,9);
        if (family==='rail') {
          for(let i=1;i<=4;i++) {
            const u = i*.16;
            if (u>lead) break;
            emit('disk',x+dx*u,y+dy*u,22-u*34,11+width*3,34+11*k,33+8*k,angle,1.2,tone,fade*.82,2.1,1.12);
          }
        } else {
          emit('helix',(ax+px)*.5,(ay+py)*.5,23,Math.hypot(px-ax,py-ay),width*4,width*5,
            angle,0,tone,fade*.89,2.7,k*15,k);
          if (family==='lance') emit('wake',(ax+px)*.5,(ay+py)*.5+20,-38,Math.hypot(px-ax,py-ay),width*4,width*5,
            angle,.65,tone,fade*.63,1.9,0,k);
        }
        return;
      }
      if (family==='fork' || family==='tether') {
        let ax=x, ay=y, az=30;
        for(let i=1;i<=8;i++) {
          const u=lead*i/8, bow=Math.sin(u*Math.PI)*mass;
          const bx=x+dx*u, by=y+dy*u+(family==='tether'?28*bow:(scatter(i+Math.floor(k*10))-0.5)*70*bow);
          const bz=30+bow*(family==='tether'?-57:(scatter(i+21)-.5)*136);
          if (family==='tether') {
            emit('link',(ax+bx)*.5,(ay+by)*.5,(az+bz)*.5,Math.hypot(bx-ax,by-ay)*1.1,16,15,
              Math.atan2(ay-by,bx-ax),i%2*1.13,tone,fade,1.65,-Math.atan2(bz-az,Math.hypot(bx-ax,by-ay)));
          } else {
            segment(ax,ay,bx,by,4.4*mass,az,3.2,fade,core,bz);
            if (i%2===0) segment(bx,by,bx+dx*.055,by+(scatter(i+23)-.5)*122,2.3,bz,2.5,fade*.82,tone,bz-46);
          }
          ax=bx; ay=by; az=bz;
        }
        emit(family==='tether'?'dart':'star',ax,ay,az,27*mass,17*mass,13*mass,angle,k,core,fade,2.9);
        return;
      }
      if (family==='bolt' || family==='repeat') {
        const lanes=family==='bolt'?1:3;
        for(let i=0;i<lanes;i++) {
          const shift = (i-(lanes-1)*.5)*11, tail = Math.max(0,k-(lanes===1?.30:.20));
          segment(x+dx*tail,y+dy*tail+shift,x+dx*k,y+dy*k+shift,(p.energy?7:4.8)*mass,
            24-i*20,3.4,fade*.44+.55,i===0?core:tone,30-i*22);
        }
        glint(x,y,42,(lanes===1?43:29)*mass,angle,Math.max(0,1-3*k));
        if (lanes>1) emit('block',x-right*k*32,y+12+82*k*k,35,13,6,6,angle+k*8,k*3,tone,fade,1.3);
        return;
      }
      if (family==='salvo' || family==='drone') {
        const n=family==='salvo'?Math.min(7,p.burst||5):4;
        for(let i=0;i<n;i++) {
          const u=extent((k-i*.033)/(1-i*.027),0,1), bow=Math.sin(Math.PI*u);
          const arc=(family==='salvo'?74+i*17:40+i*16)*mass, swirl=family==='drone'?u*6+i*1.57:u*2.5+i*.7;
          const mx=x+dx*u, my=y+dy*u-arc*bow*(family==='drone'?Math.cos(swirl):1);
          const z=16+Math.sin(swirl)*bow*(47+i*8), size=(family==='salvo'?30:37)*mass;
          const tail=Math.max(0,u-.13), tailY=y+dy*tail-arc*Math.sin(Math.PI*tail)*(family==='drone'?Math.cos(swirl-.7):1);
          emit(family==='drone'?'wing':'dart',mx,my,z,size,size*(family==='drone'?.71:.38),14,
            Math.atan2(tailY-my,dx*.13),i*.5,tone,u===0?.1:1,2.4);
          if (family==='drone' && k>.5) segment(mx,my,tx,ty,3.7,z,2.8,smooth((k-.5)*2)*.88,core,-16);
          else {
            segment(x+dx*tail,tailY,mx,my,5*mass,z-23,1.9,.82,tone,z);
            if (i%2===0) plume(x+dx*tail,tailY,z-23,(13+k*17)*mass,fade*.37);
          }
        }
        return;
      }
      if (family==='edge' || family==='crosscut' || family==='auger') {
        const radius = (41+104*snap)*mass;
        emit(family==='auger'?'helix':'blade',px,py,42,radius,radius,radius,
          angle+(family==='crosscut'?-1.05:0)+k*1.2,.42+k*.78,tone,fade*.94,2.15,0,k);
        if (family==='edge') emit('blade',px-dx*.06,py+dy*.03,-36,radius*.92,radius*1.07,radius,
          angle+k*1.2,.86,core,fade*.65,3.4,0,k);
        if (family==='crosscut') emit('blade',px+dx*.035,py,54,radius*.71,radius*.71,radius*.71,
          angle-1.63-k,.8,core,fade*.82,2.85);
        return;
      }
      if (family==='chorus' || family==='scan' || family==='crest' || family==='bloom') {
        const n=family==='chorus'?7:5;
        for(let i=0;i<n;i++) {
          const u=lead*(i+1)/n, rise=(12+i*10)*Math.sin(Math.PI*k);
          const mx=x+dx*u, my=y+dy*u;
          if (family==='scan') emit('ripple',x,planeY-i*3,-38+i*14,u*length*2,55+42*u,u*170,0,1.2,tone,fade*.69,1.85);
          else if (family==='crest') emit('wake',mx,planeY-rise*.55,8-i*28,67+rise,74+rise*.6,69,angle,.46,tone,fade*.86,2.5,0,k);
          else if (family==='bloom') {
            plume(mx,my-rise,30+(i-2)*31,27+rise*.56,fade*.73);
            ball(mx,my-rise,40+(i-2)*31,6+rise*.07,fade,1.7);
          } else emit('pillar',mx,my-rise*.7,31-i*24,14+rise*.22,42+rise*1.5,21,0,k+i*.55,tone,fade*.81,2.3,0,k);
        }
        return;
      }
      if (family==='singularity' || family==='null') {
        const size = (16+22*snap)*mass;
        if (family==='singularity') {
          ball(px,py,41,size,1,0,DARK);
          emit('vortex',px,py,21,3.5*size,3.5*size,3.5*size,angle+.22,1.1,tone,.92,2.8,0,k);
        } else emit('eclipse',px,py,24,2.8*size,2.8*size,2.8*size,angle+.22,.62,DARK,.96,0,0,k);
        return;
      }
      if (family==='shell') {
        const tail = Math.max(0,k-.18), arc = 171*mass;
        const endY = y+dy*k-arc*Math.sin(Math.PI*k), tailY = y+dy*tail-arc*Math.sin(Math.PI*tail);
        emit('dart',x+dx*k,endY,25,41*mass,17*mass,17*mass,Math.atan2(tailY-endY,dx*(k-tail)),k*5,core,1,2.5);
        segment(x+dx*tail,tailY,x+dx*k,endY,10*mass,8,1.8,fade,tone,25);
      } else if (family==='shield') {
        emit('dome',px,py,46,158*mass,152*mass,117*mass,angle-Math.PI*.5,.74,tone,.91,2.1,0,k);
        emit('bracket',px,py,60,130*mass,139*mass,110*mass,angle,.85,core,fade*.65,2.8);
      } else if (family==='breath') {
        emit('wake',(x+px)*.5,(y+py)*.5,23,Math.hypot(px-x,py-y),128*mass,114*mass,angle,.35,tone,.91*fade,2.4,0,k);
        emit('wake',(x+px)*.5,(y+py)*.5,57,Math.hypot(px-x,py-y),79*mass,65*mass,angle,-.48,core,.73*fade,3.1,0,k);
      } else if (family==='knuckle') {
        const tail=Math.max(0,lead-.22), span=length*(lead-tail);
        emit('nozzle',px-right*span*.5,py+up*span*.5,-25,span,81*mass,87*mass,angle,k*7,tone,.92*fade,2.5,0,k);
        emit('cone',px-right*span*.26,py+up*span*.26,31,span*.52,37*mass,32*mass,angle,0,core,fade,3.4);
      } else {
        const size=68*mass;
        emit('orb',px,py,54,size*1.9,size*1.7,size,angle,0,tone,.92,3.5,0,k);
        emit('vortex',px-right*15,py+up*15,21,size*1.62,size*1.42,size,angle,1.15,tone,fade*.75,2.4,0,k);
        segment(x+dx*Math.max(0,lead-.23),y+dy*Math.max(0,lead-.23),px,py,17*mass,-19,1.75,.77,tone,24);
      }
      return;
    }
    if (phase!=='impact') return;
    const size = (24+97*snap)*mass;
    const pressure = Math.max(0,1-k*3.6);
    const mode = p.finisher ? 5 : impactShapes[family];
    if (mode) {
      const pulse = smooth(extent(k*48,0,1))*(1-smooth(extent((k-.13)*3.9,0,1)));
      const reach = (.83+.26*snap)*Math.sqrt(mass);
      if (mode===5) {
        emit('inferno',x+right*28,y-56,135,552*reach,480*reach,1,0,0,tone,pulse,4.0,0,k);
        emit('ripple',x,planeY-12,47,452*reach,180*reach,350*reach,0,1.23,tone,fade*.78,3.2,0,k);
      } else if (mode===1) {
        emit('crater',x,y+13,112,330*reach,246*reach,1,0,0,tone,pulse,3.3,0,k);
        emit('ripple',x,planeY-10,44,(180+240*snap)*reach,142*reach,295*reach,0,1.23,tone,fade*.80,2.1,0,k);
      } else if (mode===2) {
        emit('beam',x-right*43,y+up*10,103,380*reach,210*reach,1,angle*.16,0,tone,pulse,4.25,0,k);
      } else if (mode===3) {
        const turn=right>0 ? -.30 : .30;
        emit('cut',x,y,113,372*reach,368*reach,1,turn,0,tone,pulse,4.1,0,k);
      } else if (mode===4) {
        emit('fire',x,y-18,112,348*reach,306*reach,1,0,0,tone,pulse,4.25,0,k);
      } else {
        const style=family==='repeat'?'stitch':family==='auger'?'bore':family==='fork'?'voltage':'strike';
        const spread=(family==='repeat'?208:family==='bolt'?229:family==='fork'?129:201)*reach;
        emit(style,x-right*9,y,83,spread,(family==='fork'?116:94)*reach,1,
          family==='auger'?angle:family==='fork'?-.26:family==='repeat'?.12:.26,0,tone,pulse*.95,3.8,0,k);
      }
      if (Number.isFinite(ground)) {
        emit('floor',x,ground-3,88,(mode===5?520:mode===6?196:415)*reach,68*reach,1,0,0,tone,
          fade*(.25+pulse*.52),.83,0,k);
      }
    }
    if (family==='shield') {
      emit('dome',x,y,52,size*1.36,size*1.36,size*1.36,angle+.12,1.11,tone,fade*.76,1.65);
      emit('bracket',x,y,44,size*1.26,size*1.13,size*1.04,angle,.85,core,fade*fade*.63,2.5);
    } else if (family==='singularity') {
      const collapse = k<.44 ? 1-k*1.45 : Math.max(.03,1-(k-.44)*3.8)*.36;
      ball(x,y,61,76*mass*collapse,Math.sqrt(fade),0,DARK);
      emit('vortex',x,y,32,(170+50*k)*mass,(170+50*k)*mass,159*mass,.34+k*.8,.96,tone,fade,2.9,0,k);
      emit('vortex',x,y,-28,size*1.72,size*1.72,size*1.52,-.42,1.18,core,fade*.52,2.4,0,-k);
      emit('star',x,y,71,64*mass,64*mass,12,angle,0,tone,Math.max(0,1-Math.abs(k-.54)*7)*.8,2.1);
    } else if (family==='null') {
      emit('eclipse',x,y,35,size*1.8,size*1.52,size*1.48,angle,.49,DARK,fade*.96,0,0,k);
      emit('bracket',x,y,61,size*1.6,size*1.48,size*1.45,angle+.46,.62,core,fade*.63,1.7);
    } else if (family==='edge' || family==='crosscut') {
      const split = smooth(extent((k-.27)*3.2,0,1)), cut = angle+.52;
      emit('blade',x,y-18*split,43,size*1.55,size*1.43,size*1.63,cut,.74,tone,fade,2.6,0,k);
      emit('blade',x,y+19*split,-36,size*1.06,size*1.13,size*1.1,cut+(family==='crosscut'?-1.88:.18),.54,core,fade*fade,3.1,0,k);
      if (family==='crosscut') emit('blade',x+size*.20,y-size*.12,67,size*.82,size*.73,size*.88,
        cut+1.62,.88,tone,fade*.75,2.9,0,k);
      if (split>0) segment(x-Math.cos(cut)*size,y+Math.sin(cut)*size,x+Math.cos(cut)*size,y-Math.sin(cut)*size,
        3.4+9*split,50,3.7,split*fade,core,6);
    } else if (family==='auger') {
      emit('helix',x,y,32,size*1.5,size*.68,size*.65,angle,k*13,tone,fade,2.7,0,k);
      glint(x,y,51,size*.72,angle,pressure);
    } else if (family==='chorus') {
      for(let i=0;i<6;i++) {
        const a = i*Math.PI/3+k;
        const up=(25+82*snap)*mass, dx=Math.cos(a)*size*.70, dz=Math.sin(a)*size*.49;
        emit('pillar',x+dx,y-up*(.18+scatter(i)*.75),dz+29,10+mass*8,up*.92,20,
          (i-2.5)*.21,i*.57,tone,fade*(.62+.3*scatter(i+2)),1.45+1.5*scatter(i+5),0,k);
      }
    } else if (family==='scan') {
      for(let i=0;i<3;i++) emit('ripple',x,planeY-i*6,-26+i*25,size*(1.1+i*.5),40+i*22,size,
        0,1.18,tone,fade*(.91-i*.17),1.95);
    } else if (family==='bloom') {
      for(let i=0;i<7;i++) {
        const a=scatter(i+4)*6.283, r=size*(.36+scatter(i+13)*.5);
        const mx=x+Math.cos(a)*r, my=y+Math.sin(a)*r*.6-38*k, z=(i-3)*20;
        plume(mx,my,z,size*.52,fade*.68);
        ball(mx,my,z+17,size*.12,fade*.82,1.8,tone);
      }
    } else if (family==='rail' || family==='lance' || family==='beam') {
      if (!p.finisher) segment(x+right*size*.74,y-up*size*.74,x-right*size*1.52,y+up*size*1.52,
        (family==='rail'?4:7+15*pressure)*mass,45,3.3,fade*.92,core,-33);
      emit(family==='lance'?'pillar':family==='beam'?'slag':'link',x,y+(family==='beam'?18:0),29,
        size*.53,size*(family==='lance'?1.94:.45),size*.79,angle+.22,k*.45,tone,fade*.79,2.25,0,k);
    } else if (family==='salvo') {
      for (let i=0;i<5;i++) {
        const t=extent((k-i*.092)*2.1,0,1), r=(22+86*smooth(t))*mass;
        const bx=x+right*(83-i*37), by=y+(scatter(i+1)-.5)*64;
        emit('plasma',bx,by,29+(i-2)*24,r,r*(.74+t*.55),r,i*.9,t*3,i%2===0?tone:core,(1-t)**2,2.67,0,t);
        if (i%2===0) emit('fire',bx,by-8,96+i*6,r*2.3,r*2.0,1,0,0,tone,Math.max(0,1-t*1.35)**1.4*.92,3.3,0,t);
        plume(bx,by-22*t,19+(i-2)*24,r*1.5,Math.sin(Math.PI*t)*.46);
      }
    } else if (family==='plasma' || family==='breath') {
      const reach=size*(family==='breath'?2.1:1.1);
      if (family==='breath') emit('fire',x,y,47,reach*1.7,size*1.25,size,angle,0,tone,fade*fade,2.75,0,k);
      for (let i=0;i<4;i++) emit('slag',x+(i-1.5)*reach*.53,planeY-24-51*fade*scatter(i),-28+i*23,
        size*.60,size*.51,size*.46,angle+i*.71,k*4,tone,fade*.88,1.55+pressure,0,k);
    } else if (family==='knuckle') {
      const distance=40+210*smooth(k);
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3+.19, radial=Math.cos(a)*distance, dz=Math.sin(a)*125;
        plume(x+radial,planeY-9-k*(36+i*5),38+dz,38+57*snap,fade*.65);
      }
    } else if (family==='shell' || family==='crest') {
      emit('ripple',x,planeY-6,8,size*1.65,size*.85,size*1.4,0,1.19,tone,fade*.75,1.9);
      emit(family==='shell'?'pillar':'wake',x,y,49,size*(family==='shell'?.63:1.8),size*1.16,size*.84,
        angle,.63,tone,fade*.83,2.13,0,k);
      glint(x,y,68,size,angle,pressure);
    } else if (family==='drone' || family==='fork' || family==='tether') {
      const n=family==='tether'?2:4;
      for(let i=0;i<n;i++) {
        const a=i*6.283/n+k, radius=family==='fork'?size*.54:size, px=x+Math.cos(a)*radius, py=y+Math.sin(a)*radius*.72;
        segment(px,py,x,y,3.5,-29+i*20,2.63,fade*.87,tone,37);
      }
      emit(family==='tether'?'dart':family==='drone'?'wing':'star',x,y,45,size*.58,size*.54,size*.48,angle,k*3,core,pressure+.16,2.5);
    } else if (family==='repeat') {
      for(let i=0;i<4;i++) glint(x+(i-1.5)*size*.31,y+(scatter(i)-.5)*size*.64,36+i*9,size*.59,
        angle+.3*i,Math.max(0,1-Math.abs(k-i*.15)*3.2));
    } else {
      glint(x,y,68,size*.92,angle,fade*fade);
      segment(x,y,x-right*size,y+up*size+size*.23,5*mass,37,2.66,fade,tone,66);
    }
    for (let i=0;i<(p.heavy?8:5);i++) {
      const a = scatter(i+4)*Math.PI*2;
      const r = size*(family==='fork'?.51:1)*(.2+scatter(i+70))*(family==='singularity'?1.52-(1-k)*.15-k*.9:.55+k*.68);
      const mx = x+Math.cos(a)*r, my=y+Math.sin(a)*r*.75+42*k*k;
      const bio=p.debris==='bio'&&i%2===0;
      emit(bio?'slag':'chip',mx,Number.isFinite(ground)?Math.min(ground,my):my,((i%3)-1)*85+18,
        (7+scatter(i+16)*18)*mass,(bio?9:2)+7*fade,bio?13:7,a,k*7,bio?'#66793e':tone,fade*.89,bio?.55:1.95);
    }
    if (Number.isFinite(ground) && (mode || p.heavy || dustyFamilies.has(family))) {
      const tail = mode===6?.65:1;
      const scorch = smooth(extent(k*7,0,1))*Math.min(1,fade*2.7);
      emit('scorch',x,ground-3,9,size*1.63,57,size*1.35,.02,1.12,DARK,scorch*.88*tail,0,0,k);
      for(let i=0;i<(mode===6?2:4);i++) {
        const climb=(ground-y)*.55+k*(128+i*16);
        plume(x+(i-1.5)*size*.42+(k*k)*25,ground-climb,25+i*17,
          size*(.38+k*.36),Math.sin(Math.PI*k)*.74*tail);
      }
    }
  }

  // Banked strips and tubes carry UVs along the direction of travel.
  function sweep(steps, corners, point) {
    const xyz=[], uv=[], indices=[];
    for (let i=0;i<=steps;i++) {
      for (let j=0;j<=corners;j++) {
        const u=i/steps, v=j/corners;
        xyz.push(...point(u,v));
        uv.push(u,v);
        if (i && j) {
          const n=i*(corners+1)+j;
          indices.push(n-corners-2,n-1,n-corners-1,n-corners-1,n-1,n);
        }
      }
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    // Vendored Three renders transparent DoubleSide materials in two draws.
    // Make these thin surfaces visible from both sides within one draw.
    const sides=indices.length;
    for (let i=0;i<sides;i+=3) indices.push(indices[i],indices[i+2],indices[i+1]);
    geometry.setIndex(indices);
    return geometry;
  }
  function silhouette(points, thickness) {
    const path=new THREE.Shape();
    path.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2) path.lineTo(points[i],points[i+1]);
    path.closePath();
    return new THREE.ExtrudeGeometry(path,{depth:thickness,bevelEnabled:false}).translate(0,0,-thickness*.5);
  }
  function buildShapes() {
    const tau=Math.PI*2, sin=Math.sin, cos=Math.cos;
    const flare=new THREE.PlaneGeometry(1,1);
    return {
      ...Object.fromEntries(flareNames.slice(1).map(name=>[name,flare])),
      gem:new THREE.IcosahedronGeometry(.56,1), chip:new THREE.OctahedronGeometry(.62,0),
      shaft:new THREE.CylinderGeometry(.48,.35,1,10,1).rotateZ(-Math.PI/2),
      cone:new THREE.ConeGeometry(.56,1,8).rotateZ(-Math.PI/2), block:new THREE.BoxGeometry(.95,.75,.75),
      disk:new THREE.TorusGeometry(.50,.045,5,32), link:new THREE.TorusGeometry(.42,.075,5,8).scale(1.15,.76,1),
      dome:new THREE.SphereGeometry(.57,12,8,0,tau,0,Math.PI*.57),
      smoke:new THREE.SphereGeometry(.63,14,10), shard:new THREE.ConeGeometry(.48,1.45,5),
      plasma:new THREE.IcosahedronGeometry(.62,3), eclipse:new THREE.TorusGeometry(.40,.15,8,32),
      pillar:new THREE.CylinderGeometry(.22,.73,1.2,5,3), slag:new THREE.DodecahedronGeometry(.6,0),
      ripple:new THREE.TorusGeometry(.52,.042,5,24).scale(1,.83,1),
      scorch:new THREE.CircleGeometry(.59,11),
      star:silhouette([-.63,0,-.12,.11,0,.52,.13,.11,.63,0,.13,-.11,0,-.52,-.12,-.11],.25),
      dart:silhouette([-.50,-.16,-.24,-.16,-.40,-.35,.12,-.21,.62,0,.12,.21,-.40,.35,-.24,.16,-.50,.16],.66),
      wing:silhouette([-.48,-.62,.56,0,-.48,.62,-.34,.15,-.08,0,-.34,-.15],.42),
      bracket:silhouette([-.52,-.56,-.32,-.56,-.05,-.13,.28,-.13,.52,0,.28,.13,-.05,.13,-.32,.56,-.52,.56,-.21,0],.26),
      blade:sweep(44,2,(u,v)=>{
        const a=-1.38+2.96*u, taper=sin(Math.PI*u)**.68;
        const side=v*2-1, r=.62+side*taper*.33;
        return [cos(a)*r,sin(a)*r,.31*u+.26*side*taper];
      }),
      helix:sweep(64,5,(u,v)=>{
        const a=u*tau*3.1, profile=.33+.16*sin(u*Math.PI), r=profile+.065*cos(v*tau);
        return [u-.5,cos(a)*r,sin(a)*r+.065*sin(v*tau)];
      }),
      vortex:sweep(64,2,(u,v)=>{
        const a=u*tau*1.83, r=.15+.63*u+(v-.5)*.19*sin(Math.PI*u);
        return [cos(a)*r,sin(a)*r,(u-.5)*.46+.14*v*sin(a)];
      }),
      wake:sweep(24,8,(u,v)=>{
        const a=(v-.5)*Math.PI*1.35, r=.05+.67*u+.05*sin(u*21+v*7);
        return [u-.5+.15*sin(v*Math.PI)*u,cos(a)*r-.22,sin(a)*r];
      }),
      nozzle:sweep(24,8,(u,v)=>{
        const r=.02+.58*u*u+.038*sin(u*37);
        return [u-.5,cos(v*tau)*r,sin(v*tau)*r];
      }),
    };
  }
  const meshVertex = `
    uniform float uPhase, uFluid;
    varying vec3 vNormal; varying vec2 vUV; varying vec3 vLocal;
    void main() {
      vNormal = normalize(normalMatrix * normal + vec3(.00001));
      vUV = uv;
      vLocal = position;
      float ripple = sin(position.x*17.0+position.y*14.0-uPhase*10.0) * sin(position.z*14.0+uPhase*8.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position+normal*ripple*uFluid*.072,1.0);
    }`;
  // A periodic noise/flow atlas, shared by the flame, gas, and blade passes.
  function flowAtlas() {
    const side=128, pixels=new Uint8Array(side*side*4);
    const random=(x,y,p)=>((Math.imul(x+17,1597334677)^Math.imul(y+53,3812015801)^Math.imul(p,1013904223))>>>8)/16777215;
    const noise=(x,y,p)=>{
      const i=Math.floor(x), j=Math.floor(y), u=smooth(x-i),v=smooth(y-j);
      const c=(a,b)=>random(a%p,b%p,p);
      return (c(i,j)*(1-u)+c(i+1,j)*u)*(1-v)+(c(i,j+1)*(1-u)+c(i+1,j+1)*u)*v;
    };
    for(let y=0;y<side;y++) for(let x=0;x<side;x++) {
      const u=x/side,v=y/side,i=(x+y*side)*4;
      pixels[i]=255*(.57*noise(u*8,v*8,8)+.29*noise(u*16,v*16,16)+.14*noise(u*32,v*32,32));
      pixels[i+1]=255*noise(u*4,v*4,4);
      pixels[i+2]=255*noise((u+.25)*4,(v+.25)*4,4);
      pixels[i+3]=255*noise(u*16,v*16,16);
    }
    const map=new THREE.DataTexture(pixels,side,side,THREE.RGBAFormat);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.minFilter=map.magFilter=THREE.LinearFilter;
    map.needsUpdate=true;
    return map;
  }

  const meshFragment = `
    varying vec3 vNormal; varying vec2 vUV; varying vec3 vLocal;
    uniform sampler2D uDepth,uFlow; uniform vec2 uResolution;
    uniform vec3 uInk,uRim,uCore; uniform float uCoverage,uHeat,uSmoke,uPhase,uFluid,uMode,uPass;
    float flowAt(vec2 uv) {
      vec2 drift=(texture2D(uFlow,uv*.39+.37).gb-.5)*.68+vec2(.04,-.23);
      float a=fract(uPhase*2.0),b=fract(uPhase*2.0+.5);
      float blend=abs(a*2.0-1.0);
      return mix(texture2D(uFlow,uv+drift*a).r,texture2D(uFlow,uv+drift*b).r,blend);
    }
    float lineDistance(vec2 p,vec2 a,vec2 b) {
      vec2 edge=b-a,d=p-a;
      return length(d-edge*clamp(dot(d,edge)/max(.0001,dot(edge,edge)),0.0,1.0));
    }
    void main() {
      float separation=(texture2D(uDepth,gl_FragCoord.xy/uResolution).r-gl_FragCoord.z)*1599.0;
      if (separation < -2.0) discard;
      if (uMode>.5) {
        vec2 p=vUV*2.0-1.0;
        float billow=flowAt(p*vec2(1.5,1.15)+vec2(.24,uPhase*.42));
        float offset=(billow-.45)*.25;
        float d=1.0;
        if (uMode<1.5) {
          float a=atan(p.y,p.x);
          float jag=flowAt(vec2(a*.62+.31,uPhase*.35+.17));
          float spikes=pow(abs(sin(a*6.0+.45)),4.0)*.52+pow(abs(sin(a*11.0+1.3+jag*2.6)),9.0)*.38;
          d=length(p*vec2(.96,1.21))-(.36+spikes*(.48+.5*jag)+offset);
        } else if (uMode<2.5) {
          float spray=pow(abs(sin(atan(p.y,p.x)*8.0+billow*3.1)),6.0);
          d=abs(p.y)*1.55+abs(p.x)*.42-(.46+offset+spray*.22);
          d=min(d,length((p-vec2(.25,.0))*vec2(1.27,1.12))-(.30+offset+spray*.28));
        } else if (uMode<3.5) {
          float cut=.58*p.x*p.x-.34;
          d=max(abs(p.y-cut)-(.45-.26*abs(p.x)+offset),abs(p.x)*.8-.71);
        } else if (uMode<4.5) {
          vec2 q=vec2(p.x-.22*p.y,p.y+.06);
          float lick=pow(abs(sin(atan(q.y,q.x)*5.0+billow*3.0+uPhase*4.0)),3.0);
          d=length(q*vec2(1.13,.96))-(.5+offset*1.8+max(0.0,p.y)*.18+lick*.2);
        } else if (uMode<5.5) {
          vec2 q=vec2(p.x+.10*sin(p.y*6.0)-offset*.8,p.y);
          float taper=.79-.47*smoothstep(-.5,1.0,p.y);
          d=max(abs(q.x)-taper-offset,abs(q.y)*.76-.64-abs(q.x)*.15);
          d=min(d,length((q+vec2(0.0,.63))*vec2(1.12,1.75))-(.63+offset));
        } else if (uMode<6.5) {
          d=max(abs(p.x)*.87+abs(p.y)*.86-.58,abs(p.y)+abs(p.x)*.22-.43-offset);
        } else if (uMode<7.5) {
          float falloff=max(0.0,1.0-dot(p,p));
          float light=falloff*falloff*falloff*uCoverage;
          gl_FragColor=vec4(uInk*.72,light*.48);
          return;
        } else if (uMode<8.5) {
          d=length(p+vec2(.19*p.y,0.0))-(.60+offset*1.8);
        } else if (uMode<9.5) {
          d=100.0;
          for(int i=0;i<3;i++) {
            float j=float(i)-1.0;
            vec2 shot=p-vec2(j*.51,j*.18+(billow-.5)*.22);
            d=min(d,abs(shot.x)*.83+abs(shot.y)*1.32-.23);
          }
        } else if (uMode<10.5) {
          vec2 q=p*vec2(1.13,.9);
          float riff=cos(q.x*19.0-uPhase*20.0+q.y*3.3);
          d=max(abs(q.x)-.76,abs(q.y)-(.59-abs(q.x)*.43));
          d=max(d,abs(riff)*.31-.22);
        } else {
          d=lineDistance(p,vec2(-.79,-.46),vec2(-.32,.24));
          d=min(d,lineDistance(p,vec2(-.32,.24),vec2(.12,-.20)));
          d=min(d,lineDistance(p,vec2(.12,-.20),vec2(.76,.46)));
          d=min(d,lineDistance(p,vec2(.26,-.05),vec2(.64,-.58)));
          d-=.10+billow*.12;
        }
        float reach=1.0-smoothstep(-.018,.11,d);
        if (reach<.015) discard;
        float hot=(1.0-smoothstep(-.66,-.4,d+(billow-.58)*.3))*(.5+.5*smoothstep(.3,.78,billow));
        float body=1.0-smoothstep(-.26,.054,d);
        float inner=1.0-smoothstep(-.62,.02,d);
        float rays=pow(abs(sin(atan(p.y,p.x)*7.0+billow*2.4)),6.0);
        vec3 back=uRim*(.56+.26*billow);
        vec3 energy=uInk*(.3+.9*billow)*body*(.7+.55*inner)+uInk*rays*inner*body*.42;
        if (uMode>4.5 && uMode<5.5) {
          // A long white-hot jet inside a much broader turbulent orange plume.
          float tongues=flowAt(p*vec2(3.8,.82)+vec2(.19,-uPhase*2.6));
          float jet=abs(p.x+sin(p.y*8.0)*.083+(tongues-.48)*.37);
          float lane=(1.0-smoothstep(.03,.15,jet))*smoothstep(-.91,-.47,p.y)*(1.0-smoothstep(.43,.91,p.y));
          float hearth=(1.0-smoothstep(.13,.42,length((p+vec2(0.0,.56))*vec2(1.0,1.5))))*.67;
          hot=max(lane,hearth)*smoothstep(.25,.71,tongues+hearth);
          // Flame body: yellow-orange near the jet, deep orange at the plume edge.
          float nearJet=1.0-smoothstep(.05,.55,jet);
          energy=mix(uInk*.95,vec3(1.45,.82,.22),nearJet*.6)*(.55+.75*tongues)*body;
        } else if (uMode>2.5 && uMode<3.5) {
          hot=(1.0-smoothstep(-.5,-.16,d+(billow-.58)*.20))*.85;
        } else if (uMode>10.5) {
          hot=1.0-smoothstep(-.12,.018,d);
        }
        energy+=uCore*hot*hot*uHeat*(.5+.3*billow);
        float amount=reach*uCoverage*smoothstep(-2.0,6.0,separation);
        gl_FragColor=uPass<.5 ? vec4(back,amount*.91) : vec4(energy,amount*body*.81);
        return;
      }
      float front=abs(vNormal.z);
      vec2 sampleUV=mix(vLocal.xy+vLocal.z*vec2(.43,.29),vUV,step(.5,uFluid)*.38);
      float flow=flowAt(sampleUV*1.37+vec2(uPhase*.14,-uPhase*.42));
      float contact=smoothstep(-2.0,mix(2.0,20.0,uSmoke),separation);
      float lit=.33+.43*max(.0,dot(vNormal,vec3(.36,.58,.73)));
      float erosion=mix(1.0,smoothstep(.16+abs(uPhase)*.35,.41+abs(uPhase)*.32,flow),uFluid);
      float hot=pow(max(.0001,front),.92)*mix(1.0,.34+.76*flow,uFluid);
      vec3 tone=uHeat>.01 ? mix(uRim,uInk,hot)*lit+uInk*uHeat*hot
        +uCore*max(0.0,uHeat-1.9)*smoothstep(.42,.94,hot)*.61 : uInk*(.54+.46*flow);
      float alpha=uCoverage*contact*erosion*mix(1.0,front*front*flow,uSmoke);
      gl_FragColor=vec4(tone,alpha);
    }`;
  const quadVertex = 'varying vec2 vUV; void main(){vUV=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
  const bloomFragment = `
    varying vec2 vUV; uniform sampler2D uImage; uniform vec2 uStep; uniform float uThreshold;
    vec3 tap(vec2 p){
      vec3 c=texture2D(uImage,p).rgb; float peak=max(max(c.r,c.g),c.b);
      return c*mix(1.0,smoothstep(1.05,1.65,peak),uThreshold);
    }
    void main(){
      vec3 c=tap(vUV)*.22+(tap(vUV+uStep)+tap(vUV-uStep))*.18;
      c+=(tap(vUV+uStep*2.25)+tap(vUV-uStep*2.25))*.14;
      c+=(tap(vUV+uStep*3.75)+tap(vUV-uStep*3.75))*.07;
      gl_FragColor=vec4(c,1.0);
    }`;
  const compositeFragment = `
    varying vec2 vUV; uniform sampler2D uPaper,uEffect,uBloom;
    uniform vec2 uShock; uniform float uOptical, uWave, uHeat, uLens, uPunch, uBloomMix;
    void main(){
      vec2 d=vUV-uShock;
      float r=length(d*vec2(1.78,1.0));
      vec2 uv=vUV;
      if (uOptical+uHeat+uLens>.001) {
        float delta=(r-uWave)*37.0;
        float wave=exp(-delta*delta);
        uv+=d*wave*uOptical*(1.0-min(1.0,r));
        uv+=d*uLens*exp(-r*r*23.0)/(.09+r);
        uv.x+=sin(vUV.y*173.0+uWave*58.0)*uHeat*exp(-r*r*30.0);
      }
      uv=clamp(uv,vec2(.001),vec2(.999));
      vec3 paper=texture2D(uPaper,uv).rgb;
      vec4 layer=texture2D(uEffect,vUV);
      vec3 light=vec3(0.0);
      if (uBloomMix>0.0) light=texture2D(uBloom,vUV).rgb*uBloomMix;
      float shadow=dot(paper,vec3(.2126,.7152,.0722));
      vec3 duotone=mix(vec3(.034,.048,.088),vec3(.72,.83,.92),smoothstep(.30,.73,shadow));
      float radiance=pow(max(.0001,layer.a),.55);
      vec3 drawn=layer.rgb/max(.0001,layer.a);
      float peak=max(max(drawn.r,drawn.g),drawn.b);
      vec3 hue=drawn/max(.0001,peak);
      float level=1.0-exp(-peak*1.15);
      vec3 mapped=mix(hue*level,vec3(level),smoothstep(1.8,4.6,peak)*.75);
      paper=mix(paper,duotone,uPunch*(.55+.45*exp(-r*r*6.0)));
      vec3 lit=mix(paper,mapped,radiance);
      vec3 colour=lit+(1.0-lit)*(1.0-exp(-light));
      gl_FragColor=vec4(clamp(colour,0.0,1.0),1.0);
    }`;

  function target(w,h,type,depthBuffer=false) {
    return new THREE.WebGLRenderTarget(w,h,{
      type,depthBuffer,stencilBuffer:false,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter
    });
  }
  function init() {
    if (failed || typeof THREE==='undefined') return false;
    if (gl) return true;
    try {
      gl=new THREE.WebGLRenderer({alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
      if (!gl.capabilities.isWebGL2 || !gl.extensions.has('EXT_color_buffer_float')) {
        gl.dispose(); gl.forceContextLoss(); gl=null; failed=true; return false;
      }
      gl.setSize(W,H,false); gl.setClearColor(0x000000,0);
      gl.info.autoReset=false;
      gl.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();failed=true;});
      stage=new THREE.Scene(); depthStage=new THREE.Scene(); composite=new THREE.Scene();
      camera=new THREE.OrthographicCamera(-W/2,W/2,H/2,-H/2,1,1600);
      camera.position.z=800; quadCamera=new THREE.Camera();
      depth=target(DEPTH_W,DEPTH_H,THREE.UnsignedByteType,true);
      depth.depthTexture=new THREE.DepthTexture(DEPTH_W,DEPTH_H,THREE.UnsignedIntType);
      hdr=target(DEPTH_W,DEPTH_H,THREE.HalfFloatType,true);
      bloomA=target(DEPTH_W/2,DEPTH_H/2,THREE.HalfFloatType);
      bloomB=target(DEPTH_W/2,DEPTH_H/2,THREE.HalfFloatType);
      shapes=buildShapes(); flow=flowAtlas();
      meshes=Array.from({length:POOL},()=>{
        const material=new THREE.ShaderMaterial({
          vertexShader:meshVertex,fragmentShader:meshFragment,transparent:true,depthWrite:true,uniforms:{
            uDepth:{value:depth.depthTexture},uResolution:{value:new THREE.Vector2(DEPTH_W,DEPTH_H)},
            uFlow:{value:flow},uMode:{value:0},uPass:{value:0},uCore:{value:new THREE.Color()},uInk:{value:new THREE.Color()},uRim:{value:new THREE.Color()},uCoverage:{value:0},uHeat:{value:0},
            uSmoke:{value:0},uFluid:{value:0},uPhase:{value:0}
          },
        });
        const mesh=new THREE.Mesh(shapes.gem,material); mesh.frustumCulled=false; mesh.visible=false;
        stage.add(mesh); return mesh;
      });
      const proxyGeometry=new THREE.PlaneGeometry(1,1);
      proxies=Array.from({length:3},()=>{
        const tex=new THREE.Texture(); tex.generateMipmaps=false; tex.minFilter=THREE.LinearFilter;
        const material=new THREE.MeshDepthMaterial({
          map:tex, alphaTest:.45, side:THREE.DoubleSide
        });
        const mesh=new THREE.Mesh(proxyGeometry,material); mesh.visible=false; mesh.frustumCulled=false;
        depthStage.add(mesh); return {mesh,tex};
      });
      floor=new THREE.Mesh(proxyGeometry,new THREE.MeshDepthMaterial({side:THREE.DoubleSide}));
      floor.rotation.x=-Math.PI*.31; floor.frustumCulled=false; floor.visible=false; depthStage.add(floor);
      base=new THREE.Texture();
      base.generateMipmaps=false; base.minFilter=THREE.LinearFilter;
      full=new THREE.ShaderMaterial({
        vertexShader:quadVertex,fragmentShader:compositeFragment,depthTest:false,depthWrite:false,
        uniforms:{
          uPaper:{value:base},uEffect:{value:hdr.texture},uBloom:{value:bloomB.texture},
          uShock:{value:new THREE.Vector2(.5,.5)},uOptical:{value:0},uWave:{value:.03},
          uHeat:{value:0},uLens:{value:0},uPunch:{value:0},uBloomMix:{value:.33}
        },
      });
      const bloomMaterial=(image,x,y,threshold)=>new THREE.ShaderMaterial({
        vertexShader:quadVertex,fragmentShader:bloomFragment,depthTest:false,depthWrite:false,
        uniforms:{uImage:{value:image},uStep:{value:new THREE.Vector2(x,y)},uThreshold:{value:threshold}}
      });
      down=bloomMaterial(hdr.texture,7.4/DEPTH_W,0,1);
      blur=bloomMaterial(bloomA.texture,0,9.4/DEPTH_H,0);
      const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),full);
      quad.frustumCulled=false; composite.add(quad);
      return true;
    } catch(error) {
      failed=true;
      gl?.dispose();
      console.warn('Three.js combat effects unavailable',error);
      return false;
    }
  }
  function resize() {
    const w=compact?640:DEPTH_W, h=compact?360:DEPTH_H;
    if (w===bufferWidth && h===bufferHeight) return;
    bufferWidth=w; bufferHeight=h;
    depth.setSize(w,h); hdr.setSize(w,h); bloomA.setSize(w/2,h/2); bloomB.setSize(w/2,h/2);
    for (const mesh of meshes) mesh.material.uniforms.uResolution.value.set(w,h);
    down.uniforms.uStep.value.x=7.4/w; blur.uniforms.uStep.value.y=9.4/h;
  }
  function begin(enabled,sx,sy,z,options) {
    using=!!enabled && !failed;
    zoom=z; shakeX=sx; shakeY=sy;
    reduced=!!options?.reduced; compact=!!options?.compact; bloomEnabled=options?.bloom!==false;
    count=0; optical=0; heat=0; lens=0; punch=0; effectGround=undefined;
    diagnostics.geometry=diagnostics.actors=diagnostics.bloom=diagnostics.calls=diagnostics.triangles=0;
    diagnostics.floor=false;
    if (meshes) for(const mesh of meshes) mesh.visible=false;
    if (proxies) for(const p of proxies) p.mesh.visible=false;
  }
  function place(mesh,x,y,z) {
    mesh.position.set((x-W*.5)*zoom+shakeX,(H*.5-y)*zoom-shakeY,z);
  }
  let activeRim = DARK, activeCore = '#fff4de';
  function emit(kind,x,y,z,w,h,d,turn,tilt,ink,opacity,heat,yaw=0,phase=0) {
    const mode=flareModes[kind] || 0;
    if (mode && mode!==7) {
      placeEffect(kind,x,y,z,w,h,d,turn,tilt,ink,opacity,heat,yaw,phase,mode,0);
    }
    placeEffect(kind,x,y,z,w,h,d,turn,tilt,ink,opacity,heat,yaw,phase,mode,mode?1:0);
  }
  function placeEffect(kind,x,y,z,w,h,d,turn,tilt,ink,opacity,heat,yaw,phase,mode,pass) {
    if (count>=(compact?COMPACT_POOL:POOL) || opacity<.025 || w<.01 || h<.01 || d<.01) return;
    if (compact && kind==='chip' && count>=11) return;
    const mesh=meshes[count++];
    mesh.geometry=shapes[kind];
    place(mesh,x,y,z);
    const scale=mode ? Math.min(1.34,zoom) : zoom;
    mesh.scale.set(w*scale,h*scale,d*scale);
    mesh.rotation.set(tilt,kind==='chip'?.52:yaw,turn,'ZYX');
    const u=mesh.material.uniforms;
    u.uInk.value.set(ink); u.uRim.value.set(activeRim); u.uHeat.value=heat; u.uCoverage.value=extent(opacity,0,1); u.uSmoke.value=kind==='smoke'?1:0;
    u.uPhase.value=phase; u.uFluid.value=fluidShapes.has(kind)?1:0;
    u.uMode.value=mode; u.uPass.value=pass; u.uCore.value.set(activeCore);
    const material=mesh.material;
    material.depthWrite=!mode && kind!=='smoke' && opacity>.49;
    material.blending=pass ? THREE.CustomBlending : THREE.NormalBlending;
    material.blendSrc=THREE.SrcAlphaFactor; material.blendDst=THREE.OneFactor;
    material.blendSrcAlpha=THREE.OneFactor; material.blendDstAlpha=THREE.OneMinusSrcAlphaFactor;
    mesh.renderOrder=mode===7 ? -1 : mode ? 1+pass : 0;
    mesh.visible=true;
  }
  function queue(phase,p,k,from,to,ground,impactFrame=false) {
    if (!using || !init()) return false;
    activeRim = p.rim || DARK; activeCore = p.core || '#fff4de';
    if (Number.isFinite(ground)) effectGround=ground;
    layout(emit,phase,p,k,from[0],from[1],to[0],to[1],ground);
    if (!reduced && phase==='impact' && k<1) {
      const f=p.family, gravity=f==='singularity'||f==='null';
      const thermal=f==='plasma'||f==='lance'||f==='shell'||f==='breath'||f==='salvo';
      const signature=p.finisher || (impactShapes[f] && impactShapes[f]!==6);
      const shock=(signature?.68:p.heavy||gravity||f==='rail'?.34:.10)*(1-k)**2.4;
      if (shock>optical && (!compact || shock>.08)) {
        optical=shock;
        lens=gravity&&!compact?.16*(1-k)**2:0;
        heat=(thermal||p.finisher)&&!compact?.019*Math.sin(Math.PI*k)*Math.sqrt(1-k):0;
        punch=impactFrame&&!compact?(p.finisher?.91:.76):0;
        shockX=((from[0]-W*.5)*zoom+shakeX+W*.5)/W;
        shockY=((H*.5-from[1])*zoom-shakeY+H*.5)/H;
        full.uniforms.uWave.value=.047+k*.47;
      }
    }
    return true;
  }
  function render(canvas,actors) {
    if (!using || !gl || !count || failed) return null;
    let actorCount=0;
    try {
      resize();
      for(const key of actorKeys) {
        const a=actors[key], ink=a?.depthInk;
        if (!a?.visible || a.alpha<.5 || !ink?.frame) continue;
        const {mesh,tex}=proxies[actorCount++];
        if (tex.image!==ink.frame) {
          if (tex.image && (tex.image.width!==ink.frame.width || tex.image.height!==ink.frame.height)) tex.dispose();
          tex.image=ink.frame;
          tex.needsUpdate=true;
        }
        const tilt = ink.tilt || 0;
        place(mesh,a.x+a.ox-Math.sin(tilt)*ink.centerY,a.y+a.oy+Math.cos(tilt)*ink.centerY,0);
        mesh.rotation.z = -tilt;
        mesh.scale.set(ink.width*zoom*ink.flip,ink.height*zoom,1);
        mesh.visible=true;
      }
      floor.visible=Number.isFinite(effectGround);
      if (floor.visible) {
        place(floor,W*.5,effectGround+100,145*zoom);
        floor.scale.set(W*zoom*2,490*zoom,1);
      }
      // The effect stage is never rendered into the target it samples.
      gl.info.reset();
      gl.setRenderTarget(depth); gl.render(depthStage,camera);
      gl.setRenderTarget(hdr); gl.render(stage,camera);
      const quad=composite.children[0];
      if (bloomEnabled) {
        quad.material=down; gl.setRenderTarget(bloomA); gl.render(composite,quadCamera);
        quad.material=blur; gl.setRenderTarget(bloomB); gl.render(composite,quadCamera);
      }
      base.image=canvas; base.needsUpdate=true;
      full.uniforms.uShock.value.set(shockX,shockY);
      full.uniforms.uOptical.value=optical;
      full.uniforms.uHeat.value=heat; full.uniforms.uLens.value=lens; full.uniforms.uPunch.value=punch;
      full.uniforms.uBloomMix.value=bloomEnabled?.84:0;
      quad.material=full; gl.setRenderTarget(null); gl.render(composite,quadCamera);
      diagnostics.geometry=count; diagnostics.actors=actorCount; diagnostics.bloom=bloomEnabled?3:0;
      diagnostics.floor=floor.visible; diagnostics.calls=gl.info.render.calls; diagnostics.triangles=gl.info.render.triangles;
      return gl.domElement;
    } catch(error) {
      failed=true;
      gl.setRenderTarget(null);
      console.warn('Switched to Canvas combat effects',error);
      return null;
    }
  }
  function measureEnergy() {
    if (!count || !gl || failed) return null;
    const w=320,h=180;
    if (!probe) {
      probe=target(w,h,THREE.UnsignedByteType);
      probePixels=new Uint8Array(w*h*4);
      probeMaterial=new THREE.ShaderMaterial({
        vertexShader:quadVertex, depthTest:false, depthWrite:false,
        uniforms:{image:{value:hdr.texture}},
        fragmentShader:`varying vec2 vUV;uniform sampler2D image;
          void main(){
            vec4 c=texture2D(image,vUV);
            float bright=max(c.r,max(c.g,c.b));
            gl_FragColor=vec4(step(1.05,bright),step(.21,bright)*step(.1,c.a),min(1.0,bright/4.0),1.0);
          }`
      });
    }
    const quad=composite.children[0];
    quad.material=probeMaterial; gl.setRenderTarget(probe); gl.render(composite,quadCamera);
    gl.readRenderTargetPixels(probe,0,0,w,h,probePixels);
    gl.setRenderTarget(null); quad.material=full;
    let hdrPixels=0, litPixels=0, min=w, max=-1;
    for(let i=0;i<probePixels.length;i+=4) {
      hdrPixels+=probePixels[i]>0;
      if (!probePixels[i+1]) continue;
      litPixels++;
      const x=(i>>2)%w;
      min=Math.min(min,x); max=Math.max(max,x);
    }
    return {hot:hdrPixels/(w*h),area:litPixels/(w*h),width:Math.max(0,max-min+1)/w};
  }
  return {begin,queue,render,layout,measureEnergy,diagnostics:()=>({...diagnostics,limit:compact?COMPACT_POOL:POOL,hardware:!!gl&&!failed})};
})();
