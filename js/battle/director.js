// Sampleable choreography and event times on the battle's game-time clock.
'use strict';
const BATTLE_DIRECTOR = (() => {
  const clamp = (k, min=0, max=1) => Math.max(min,Math.min(max,k));
  const smooth = k => k*k*(3-2*k);
  const lerp = (a,b,k) => a+(b-a)*k;
  const showcases=new Set(['beam','lance','knuckle','edge','crosscut','plasma']);
  const specialty=p=>p.finisher || p.heavy || showcases.has(p.family);

  function sample(keys, time, output) {
    const i = keys.findIndex(key => key[0] >= time);
    const left = keys[Math.max(0, i < 0 ? keys.length-1 : i-1)];
    const right = keys[i < 0 ? keys.length-1 : i];
    const k = left===right ? 0 : smooth(clamp((time-left[0])/(right[0]-left[0])));
    for (let n=0;n<output.length;n++) output[n] = lerp(left[n+1],right[n+1],k);
  }

  function compile(profile,{final=true,finisher=false}={}) {
    const design = CHOREO[profile.family] || CHOREO.bolt;
    const hold = Math.max(54,Math.min(110,profile.hold ?? 54));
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
    const contact = at, recovery = final ? Math.min(350,profile.impact*.37) : 168;
    const duration = contact+recovery+(design.dash?125:0);
    const overshoot = contact+Math.min(100,recovery*.45);
    const [wind,launch,fly,hit,settle] = design.body;
    const [wide,travelCam,impactCam] = design.camera;
    const actorKeys = [[0,0,0,0],[profile.charge*.84,...wind],[release+20,...launch],
      [release+(strikes[0].travel*.54),...fly],[contact,...hit],[overshoot,...settle],[duration,0,0,0]];
    const cameraKeys = [[0,.5,0,1],[profile.charge*.66,...wide],[release,...wide],
      [release+(contact-release)*.41,...travelCam],[contact,...impactCam],
      [overshoot,.5+(impactCam[0]-.5)*.88,impactCam[1]*.65,impactCam[2]-.09],[duration,.5,0,1]];
    if (finisher || specialty(profile)) {
      const close=finisher?2.48:profile.family==='knuckle'?2.25:2.14;
      const whip=Math.min(92,Math.max(45,(contact-release)*.35));
      cameraKeys.splice(2,3,
        [profile.charge*.85,.045,-65,close],[release,.09,-55,close],
        [Math.min(contact-1,release+whip),.68,-26,1.14],[release+(contact-release)*.64,...travelCam]);
    }
    const shots = [
      {start:0,end:profile.charge*.66,beat:'windup'},
      {start:profile.charge*.66,end:profile.charge,beat:'telegraph'},
      {start:profile.charge,end:release,beat:'hold'},
      {start:release,end:contact,beat:'travel',plate:design.plate},
      {start:contact,end:overshoot,beat:'impact'},
      {start:overshoot,end:duration,beat:'aftermath'},
    ];
    function evaluateAt(time,out={camera:[0,0,0],actor:[0,0,0]}) {
      sample(cameraKeys,time,out.camera);
      sample(actorKeys,time,out.actor);
      out.beat = shots.find(shot=>shot.end>time)?.beat || 'result';
      out.holdMix=out.beat==='hold' ? clamp((time-profile.charge)/hold)*(profile.finisher?.68:.29) : 0;
      out.close=out.camera[2]>1.89;
      out.plateMix=out.beat==='travel' ? Math.sin(Math.PI*clamp((time-release)/(contact-release))) : 0;
      return out;
    }
    return {duration,release,contact,shots,strikes,design,evaluateAt};
  }

  function reactionAt(name,time,strength,out) {
    const [duration,distance,rise,tilt] = CHOREO_REACTIONS[name] || CHOREO_REACTIONS.flinch;
    const k=clamp(time/duration);
    const recoil=k<.22 ? smooth(k/.22) : 1-smooth((k-.22)/.78);
    const bounce=name==='juggle'||name==='stagger'||name==='jolt'||name==='stitched';
    out.x=distance*recoil*(bounce ? .79+.21*Math.cos(k*22) : 1)*strength;
    if (name==='stitched') out.x += distance*Math.sin(k*Math.PI)*.48*strength;
    out.y=-rise*Math.sin(k*Math.PI)*(bounce ? .67+.33*Math.abs(Math.cos(k*7)) : 1)*strength;
    out.tilt=tilt*recoil*strength;
    out.squash=1+(.15*recoil-.29*Math.sin(Math.PI*Math.min(1,k*5)))*Math.min(1.3,strength);
    return k<1;
  }

  function framing(shot, start, target, width, height, out) {
    const [focus,lift,zoom]=shot.camera;
    const aim=start+(target-start)*focus;
    const margin=(zoom-1)*width*.5, vertical=(zoom-1)*height*.5;
    let offset=(width*.5-aim)*zoom;
    if (!shot.close) {
      // Preserve silhouettes in wide shots, and keep the intended torso in
      // the safe band when the shot is wide enough to include just one actor.
      const padding=155*zoom;
      const left=width*.5+(Math.min(start,target)-width*.5)*zoom-padding;
      const right=width*.5+(Math.max(start,target)-width*.5)*zoom+padding;
      if (right-left<=width-24) offset=clamp(offset,12-left,width-12-right);
    }
    out.x=clamp(offset,-margin,margin);
    out.y=clamp((shot.close?57-lift:-lift)*zoom,-vertical,vertical);
    out.zoom=zoom;
    return out;
  }
  let dashPlate;
  function drawDashPlate(ctx,width,height,amount,dir,age) {
    if (amount<=.035) return;
    if (!dashPlate) {
      dashPlate=document.createElement('canvas');
      dashPlate.width=960; dashPlate.height=540;
      const ink=dashPlate.getContext('2d'), dusk=ink.createLinearGradient(0,0,0,540);
      dusk.addColorStop(0,'#070b1c'); dusk.addColorStop(.52,'#24384a'); dusk.addColorStop(1,'#070b1c');
      ink.fillStyle=dusk; ink.fillRect(0,0,960,540);
      for(let i=0;i<108;i++) {
        const y=(i*131)%540, x=(i*197)%1110-96, len=47+(i*67)%426;
        const centre=Math.abs(y-270)/270;
        ink.fillStyle=i%6===0?'#c3e7fb':'#536d8d';
        ink.globalAlpha=(.1+i%8*.075)*(.43+.57*centre);
        ink.beginPath(); ink.moveTo(x,y); ink.lineTo(x+len,y-i%7-1);
        ink.lineTo(x+len+22,y); ink.closePath(); ink.fill();
      }
    }
    ctx.save(); ctx.globalAlpha=Math.min(1,amount*.94);
    if (dir<0) {ctx.translate(width,0);ctx.scale(-1,1);}
    const pan=(age*.92)%width;
    ctx.drawImage(dashPlate,-pan,0,width,height);
    ctx.drawImage(dashPlate,width-pan,0,width,height);
    ctx.restore();
  }
  return {compile,reactionAt,framing,specialty,drawDashPlate};
})();
