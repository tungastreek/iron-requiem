// Sampleable choreography and event times on the battle's game-time clock.
// Camera grammar (ir-battle-director): a sequence is a short list of held shots.
// A shot either holds, or makes one eased move that respects the comfort caps;
// composition changes between shots are hard cuts. At most one whip-pan per
// special, always smeared by the renderer and landing on a held frame.
'use strict';
const BATTLE_DIRECTOR = (() => {
  const clamp = (k, min=0, max=1) => Math.max(min,Math.min(max,k));
  const smooth = k => k*k*(3-2*k);
  const inOut = k => k<.5 ? 4*k*k*k : 1-(-2*k+2)**3/2;
  const lerp = (a,b,k) => a+(b-a)*k;
  const soft = (v,m) => m<=1e-6 ? 0 : m*Math.tanh(v/m);
  // Comfort budget. Peak speeds are measured in screen widths and zoom units per second.
  const COMFORT = Object.freeze({ pan:1.0, zoom:1.0, whipMs:200, whipMax:1, holdAfterWhip:400 });
  const LAYOUT = Object.freeze({ width:1280, height:720, start:330, target:950, y:410 });
  const MODES = new Set(['full','gentle','static']);
  // Specials are the big moves (finishers, combos, flagged heavy weapons). Ordinary
  // beams, punches and slashes keep their identity in a calmer three-shot pattern.
  const specialty = p => !!(p.finisher || p.combo || p.heavy);

  function sample(keys, time, output) {
    const i = keys.findIndex(key => key[0] >= time);
    const left = keys[Math.max(0, i < 0 ? keys.length-1 : i-1)];
    const right = keys[i < 0 ? keys.length-1 : i];
    const k = left===right ? 0 : smooth(clamp((time-left[0])/(right[0]-left[0])));
    for (let n=0;n<output.length;n++) output[n] = lerp(left[n+1],right[n+1],k);
  }

  // Screen offset of a composition on the reference layout, used to cap move speed.
  const probe = {};
  function offsetOf(c) {
    framing({camera:c,close:c[2]>1.5},LAYOUT.start,LAYOUT.target,LAYOUT.width,LAYOUT.height,probe);
    return probe;
  }
  // Shrink a move until the eased path's peak speed fits the comfort caps. The
  // path is sampled because framing clamps make screen motion non-linear.
  function limited(from,to,ms,caps=COMFORT) {
    if (ms<=0) return from.slice();
    const steps=32, dt=ms/1000/steps;
    const fits=k=>{
      let px, py, pz;
      for (let i=0;i<=steps;i++) {
        const e=inOut(i/steps), c=from.map((v,n)=>lerp(v,lerp(v,to[n],k),e)), b=offsetOf(c);
        if (i>0) {
          if (Math.hypot(b.x-px,b.y-py)/LAYOUT.width/dt>caps.pan*.97) return false;
          if (Math.abs(b.zoom-pz)/dt>caps.zoom*.97) return false;
        }
        px=b.x; py=b.y; pz=b.zoom;
      }
      return true;
    };
    if (fits(1)) return to.slice();
    let lo=0, hi=1;
    for (let i=0;i<14;i++) { const mid=(lo+hi)/2; if (fits(mid)) lo=mid; else hi=mid; }
    return from.map((v,i)=>lerp(v,to[i],lo));
  }

  function compose(hint,[f0,f1],[l0,l1],[z0,z1]) {
    return [clamp(hint[0],f0,f1),clamp(hint[1],l0,l1),clamp(hint[2],z0,z1)];
  }

  function compile(profile,{final=true,finisher=false,camera='full'}={}) {
    const design = CHOREO[profile.family] || CHOREO.bolt;
    const mode = MODES.has(camera) ? camera : 'full';
    const special = finisher || specialty(profile);
    const hold = clamp(profile.hold ?? 90,90,160);
    const release = profile.charge+hold;
    const strikes = [];
    let at = release;
    const burst = profile.family==='salvo' ? 1 : clamp(Math.floor(profile.burst || 1),1,8);
    for (let i=0;i<burst;i++) {
      const travel=profile.travel*(i>0&&profile.family==='repeat'?.72:1);
      const last = i===burst-1;
      strikes.push({at,travel,contact:at+travel,last,commit:final&&last});
      at += travel+(last ? 0 : profile.family==='repeat'?25:55);
    }
    const contact = at;
    // The aftermath is where the eye catches up: the camera stays still or drifts slowly.
    const recovery = final ? clamp(profile.impact*(special?.8:.62),special?950:650,special?1200:950) : 240;
    const duration = contact+recovery;
    const overshoot = contact+Math.min(110,recovery*.3);
    const [wind,launch,fly,hit,settle] = design.body;
    const [wideHint,travelHint,impactHint] = design.camera;
    // Dash attackers stay at the target through the aftermath; the cut back to the
    // wide shot at the end of the sequence carries them home (no on-screen snap-back).
    const home = design.dash ? settle : [0,0,0];
    const actorKeys = [[0,0,0,0],[profile.charge*.84,...wind],[release+20,...launch],
      [release+(strikes[0].travel*.54),...fly],[contact,...hit],[overshoot,...settle],[duration,...home]];

    // ---- shots
    const two = compose(wideHint,[.28,.45],[-45,25],[1.06,1.22]);
    const travelComp = compose(travelHint,[.4,.68],[-45,25],[1.04,1.2]);
    const impactComp = compose(impactHint,[.62,.9],[-40,25],[1.12,1.4]);
    const push = (c,dz) => [c[0],c[1],c[2]+dz];
    const shots = [];
    const shot = (start,end,from,to,o={}) => {
      const from2 = from.slice(), mv0 = o.mv0 ?? start, mv1 = o.mv1 ?? end;
      const to2 = o.whip ? to.slice() : limited(from2,to,mv1-mv0);
      shots.push({start,end,from:from2,to:to2,mv0,mv1,whip:!!o.whip,cut:!!o.cut});
      return to2;
    };
    if (mode==='static') {
      shot(0,duration,[.5,0,1],[.5,0,1]);
    } else if (!special) {
      let c = shot(0,release,two,two,{cut:true});
      c = shot(release,contact,c,design.dash ? impactComp : travelComp);
      // Continue smoothly when the travel move already landed near the impact framing; cut otherwise.
      const near = Math.abs(c[0]-impactComp[0])<=.08 && Math.abs(c[2]-impactComp[2])<=.12;
      shot(contact,duration,near ? c : impactComp,push(impactComp,-.04),{cut:!near,mv0:contact+180});
    } else {
      const big = finisher ? .12 : 0, gentle = mode==='gentle';
      const zcap = z => gentle ? Math.min(1.4,z) : z;
      const close = [.02,-28,zcap(1.74+big+(profile.family==='knuckle'?.05:0))];
      const impactClose = [.96,-18,zcap(1.56+big)];
      const splitAt = profile.charge*.55;
      shot(0,splitAt,close,push(close,.05),{cut:true});
      let c = shot(splitAt,release,two,push(two,.04),{cut:true});
      const whipOk = !gentle && !design.dash && contact-release>=COMFORT.whipMs+40;
      if (whipOk) {
        shot(release,release+COMFORT.whipMs,c,impactClose,{whip:true});
        shot(release+COMFORT.whipMs,contact,impactClose,impactClose);
        shot(contact,duration,impactClose,push(impactClose,-.08),{mv0:contact+180});
      } else {
        c = shot(release,contact,c,travelComp);
        shot(contact,duration,impactClose,push(impactClose,-.08),{cut:true,mv0:contact+180});
      }
    }
    const beats = [
      {start:0,end:profile.charge*.66,beat:'windup'},
      {start:profile.charge*.66,end:profile.charge,beat:'telegraph'},
      {start:profile.charge,end:release,beat:'hold'},
      {start:release,end:contact,beat:'travel',plate:design.plate},
      {start:contact,end:overshoot,beat:'impact'},
      {start:overshoot,end:duration,beat:'aftermath'},
    ];
    function evaluateAt(time,out={camera:[0,0,0],actor:[0,0,0]}) {
      out.camera ||= [0,0,0]; out.actor ||= [0,0,0];
      const s = shots.find(x=>time<x.end) || shots[shots.length-1];
      const span = Math.max(1,s.mv1-s.mv0), k = clamp((time-s.mv0)/span);
      const e = s.whip ? smooth(k) : inOut(k);
      for (let n=0;n<3;n++) out.camera[n] = lerp(s.from[n],s.to[n],e);
      sample(actorKeys,time,out.actor);
      out.beat = beats.find(b=>b.end>time)?.beat || 'result';
      out.holdMix = out.beat==='hold' ? clamp((time-profile.charge)/hold)*(profile.finisher?.6:.25) : 0;
      out.close = out.camera[2]>1.5;
      out.whip = s.whip && k>0 && k<1 ? Math.sin(Math.PI*k) : 0;
      out.moving = out.whip>0 || (k>0 && k<1 && s.from.some((v,n)=>Math.abs(v-s.to[n])>1e-4));
      // Speed lines ease in and out over at least 120 ms and never exceed 70 % strength.
      const travelSpan = contact-release, inTravel = time-release;
      out.plateMix = out.beat==='travel' && travelSpan>0
        ? .7*clamp(Math.min(inTravel,travelSpan-inTravel)/120) : 0;
      return out;
    }
    return {duration,release,contact,shots,strikes,design,evaluateAt,special,mode};
  }

  // Reactions are spring-like: a fast recoil, a slower settle and at most two
  // visible oscillations (about 5 Hz), never the old high-frequency bounce.
  function reactionAt(name,time,strength,out) {
    const [duration,distance,rise,tilt] = CHOREO_REACTIONS[name] || CHOREO_REACTIONS.flinch;
    const k=clamp(time/duration);
    const recoil=k<.22 ? smooth(k/.22) : 1-smooth((k-.22)/.78);
    const bounce=name==='juggle'||name==='stagger'||name==='jolt'||name==='stitched';
    const wobble=bounce ? .16*Math.exp(-3.5*k)*Math.sin(Math.max(0,time)/1000*Math.PI*2*5) : 0;
    out.x=distance*recoil*(1+wobble)*strength;
    if (name==='stitched') out.x += distance*Math.sin(k*Math.PI)*.48*strength;
    out.y=-rise*Math.sin(k*Math.PI)*(1+wobble*.5)*strength;
    out.tilt=tilt*recoil*strength;
    out.squash=1+(.12*recoil-.2*Math.sin(Math.PI*Math.min(1,k*4))*Math.exp(-2*k))*Math.min(1.3,strength);
    return k<1;
  }

  // Frames a composition [focus 0=attacker..1=defender, lift, zoom]. The aim point
  // uses the actors' fixed core heights, not their animated offsets, so jumps and
  // lunges read against a stable horizon.
  function framing(shot, start, target, width, height, out, startY, targetY) {
    const [focus,lift,zoom]=shot.camera;
    const ay = Number.isFinite(startY) ? startY : height*.57;
    const dy = Number.isFinite(targetY) ? targetY : height*.57;
    const aimX=start+(target-start)*focus;
    const aimY=ay+(dy-ay)*focus+clamp(lift,-60,40)*.5;
    const margin=(zoom-1)*width*.5, vertical=(zoom-1)*height*.5;
    // Linear in focus and zoom, so eased moves stay smooth. Compositions are
    // chosen at compile time to keep both machines readable in wide shots.
    const offset=(width*.5-aimX)*zoom;
    // Soft edge limits keep the backdrop covered without kinking the motion.
    out.x=soft(offset,margin);
    out.y=soft((height*.52-aimY)*zoom,vertical);
    out.zoom=zoom;
    return out;
  }

  // Speed lines are an overlay on the current backdrop, never a replacement plate.
  let dashPlate;
  function drawDashPlate(ctx,width,height,amount,dir,age) {
    if (amount<=.035) return;
    if (!dashPlate) {
      dashPlate=document.createElement('canvas');
      dashPlate.width=960; dashPlate.height=540;
      const ink=dashPlate.getContext('2d');
      for(let i=0;i<96;i++) {
        const y=(i*131)%540, x=(i*197)%1110-96, len=60+(i*67)%420;
        const centre=Math.abs(y-270)/270;
        ink.fillStyle=i%5===0?'#ffffff':'#dbe8f5';
        ink.globalAlpha=(.08+i%8*.05)*(.35+.65*centre);
        ink.beginPath(); ink.moveTo(x,y); ink.lineTo(x+len,y-i%5-1);
        ink.lineTo(x+len+18,y); ink.closePath(); ink.fill();
      }
    }
    const k=Math.min(.7,amount);
    ctx.save();
    ctx.fillStyle=`rgba(6,9,20,${(k*.22).toFixed(3)})`; ctx.fillRect(0,0,width,height);
    ctx.globalAlpha=k; ctx.globalCompositeOperation='screen';
    if (dir<0) {ctx.translate(width,0);ctx.scale(-1,1);}
    const pan=(age*.92)%width;
    ctx.drawImage(dashPlate,-pan,0,width,height);
    ctx.drawImage(dashPlate,width-pan,0,width,height);
    ctx.restore();
  }
  return {compile,reactionAt,framing,specialty,drawDashPlate,COMFORT};
})();
