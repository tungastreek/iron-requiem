// Sampleable choreography and event times on the battle's game-time clock.
'use strict';
const BATTLE_DIRECTOR = (() => {
  const clamp = (k, min=0, max=1) => Math.max(min,Math.min(max,k));
  const smooth = k => k*k*(3-2*k);
  const lerp = (a,b,k) => a+(b-a)*k;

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
    if (finisher) cameraKeys.splice(2,0,[profile.charge*.85,(wide[0]+.5)/2,wide[1]-22,wide[2]+.04]);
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
      out.holdMix=out.beat==='hold' ? clamp((time-profile.charge)/hold)*.27 : 0;
      out.plateMix=out.beat==='travel' ? Math.sin(Math.PI*clamp((time-release)/(contact-release))) : 0;
      return out;
    }
    return {duration,release,contact,shots,strikes,design,evaluateAt};
  }

  function reactionAt(name,time,strength,out) {
    const [duration,distance,rise,tilt] = CHOREO_REACTIONS[name] || CHOREO_REACTIONS.flinch;
    const k = clamp(time/duration), snap = (1-Math.exp(-k*12))*(1-k)**1.5;
    const bounce=name==='juggle'||name==='stagger'||name==='jolt'||name==='stitched';
    out.x=distance*snap*(bounce ? .6+.4*Math.cos(k*22) : 1)*strength;
    if (name==='stitched') out.x += distance*Math.sin(k*Math.PI)*.72*strength;
    out.y=-rise*Math.sin(k*Math.PI)*(bounce ? Math.abs(Math.cos(k*7)) : 1)*strength;
    out.tilt=tilt*snap*strength;
    return k<1;
  }
  return {compile,reactionAt};
})();
