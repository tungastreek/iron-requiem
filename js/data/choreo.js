// Camera cues are [focus from attacker to defender, vertical offset, zoom].
// Body tracks key [windup crest, release, mid-travel, contact, overshoot].
// Each key is [pixels along facing, vertical pixels, fraction of target gap].
'use strict';
const CHOREO = {
  bolt:        { camera:[[.13,-10,1.23],[.83,-18,1.27],[.65,-4,1.11]], body:[[16,0,0],[-13,0,0],[8,0,0],[2,0,0],[11,0,0]], reaction:'flinch', plate:'tracer' },
  repeat:      { camera:[[.24,10,1.16],[.48,22,1.18],[.81,12,1.21]], body:[[-4,0,0],[36,-7,0],[71,-20,0],[118,-4,0],[142,4,0]], reaction:'stitched', plate:'tracer' },
  shell:       { camera:[[.22,26,1.18],[.52,-57,1.11],[.82,25,1.33]], body:[[-25,13,0],[-43,5,0],[-28,0,0],[-16,0,0],[-23,4,0]], reaction:'slide', plate:'arc' },
  salvo:       { camera:[[.18,-50,1.21],[.43,-103,1.12],[.82,-40,1.31]], body:[[4,-23,0],[-11,-14,0],[3,-8,0],[1,4,0],[-8,9,0]], reaction:'juggle', plate:'arc' },
  beam:        { camera:[[.19,-31,1.36],[.53,-14,1.08],[.88,-24,1.39]], body:[[7,1,0],[-22,0,0],[-37,-3,0],[-32,0,0],[-25,0,0]], reaction:'burn', plate:'tracer' },
  lance:       { camera:[[.08,-35,1.52],[.48,20,1.04],[.91,-26,1.54]], body:[[-30,18,0],[-55,7,0],[-75,2,0],[-57,0,0],[-48,15,0]], reaction:'hurl', plate:'radial' },
  edge:        { camera:[[.17,-43,1.36],[.64,-53,1.22],[.98,-29,1.29]], body:[[-32,-8,0],[0,-24,0],[-8,-72,.48],[-18,-18,1],[65,-4,1]], reaction:'slice', plate:'tracer', dash:true },
  crosscut:    { camera:[[.14,-74,1.27],[.44,-98,1.17],[.86,-26,1.38]], body:[[-14,-46,0],[0,-87,0],[8,-131,.51],[-36,-30,1],[28,-22,1]], reaction:'juggle', plate:'radial', dash:true },
  knuckle:     { camera:[[.09,37,1.42],[.43,2,1.13],[.78,27,1.19]], body:[[-54,14,0],[-31,0,0],[-12,-21,.36],[-125,-2,1],[-130,14,1]], reaction:'launch', plate:'radial', dash:true },
  auger:       { camera:[[.32,33,1.21],[.66,27,1.12],[.85,21,1.41]], body:[[-46,9,0],[-13,-13,0],[-55,-29,.59],[-91,-7,1],[-76,1,1]], reaction:'pin', plate:'tracer', dash:true },
  drone:       { camera:[[.26,-78,1.19],[.64,-83,1.1],[.82,-51,1.23]], body:[[5,-39,0],[4,-52,0],[12,-67,0],[9,-64,0],[9,-54,0]], reaction:'stagger', plate:'arc' },
  plasma:      { camera:[[.09,-24,1.45],[.37,-69,1.22],[.87,3,1.35]], body:[[-16,6,0],[19,-17,0],[28,-13,0],[22,-1,0],[10,11,0]], reaction:'melt', plate:'radial' },
  singularity: { camera:[[.21,-58,1.24],[.54,-112,1.11],[.75,-74,1.51]], body:[[1,-36,0],[12,-83,0],[12,-94,0],[6,-78,0],[1,-56,0]], reaction:'drag', plate:'radial' },
  chorus:      { camera:[[.16,-75,1.38],[.49,-41,1.21],[.71,-57,1.31]], body:[[1,-16,0],[4,-29,0],[8,-34,0],[8,-39,0],[6,-31,0]], reaction:'lift', plate:'radial' },
  breath:      { camera:[[.16,6,1.3],[.57,-28,1.11],[.76,-1,1.23]], body:[[-9,9,0],[21,-5,0],[33,-11,0],[24,-16,0],[13,-6,0]], reaction:'burn', plate:'arc' },
  rail:        { camera:[[.1,-29,1.41],[.59,-12,1.11],[.92,-31,1.42]], body:[[-36,11,0],[-60,-7,0],[-49,-11,0],[-34,0,0],[-29,9,0]], reaction:'slide', plate:'tracer' },
  fork:        { camera:[[.22,-75,1.31],[.52,-100,1.16],[.88,-57,1.35]], body:[[6,-22,0],[9,-44,0],[5,-48,0],[8,-39,0],[0,-25,0]], reaction:'jolt', plate:'arc' },
  tether:      { camera:[[.16,-2,1.29],[.64,21,1.11],[.68,-7,1.42]], body:[[15,7,0],[12,-13,0],[-14,1,0],[-31,8,0],[-58,16,0]], reaction:'reel', plate:'tracer' },
  scan:        { camera:[[.2,-5,1.18],[.67,-8,1.04],[.76,-8,1.23]], body:[[4,-13,0],[8,-8,0],[8,-4,0],[1,-5,0],[0,-5,0]], reaction:'jolt', plate:'radial' },
  shield:      { camera:[[.15,17,1.29],[.55,27,1.07],[.8,37,1.24]], body:[[-9,17,0],[21,1,0],[31,1,.05],[22,4,.08],[12,7,.03]], reaction:'hurl', plate:'radial' },
  bloom:       { camera:[[.15,-39,1.23],[.57,-99,1.1],[.78,-33,1.25]], body:[[2,-8,0],[7,-41,0],[11,-22,0],[2,-29,0],[0,-12,0]], reaction:'melt', plate:'arc' },
  null:        { camera:[[.26,-54,1.21],[.48,-73,1.25],[.87,-44,1.44]], body:[[-8,-33,0],[-8,-55,0],[-11,-57,0],[-15,-63,0],[-12,-48,0]], reaction:'drag', plate:'radial' },
  crest:       { camera:[[.23,24,1.3],[.54,18,1.06],[.86,24,1.19]], body:[[-14,8,0],[11,-8,0],[22,-3,0],[36,5,0],[20,14,0]], reaction:'launch', plate:'arc' },
};

const CHOREO_REACTIONS = {
  // [length in ms, peak displacement (away from impact), rise, settling angle]
  flinch:[160,19,3,.01], stagger:[255,44,7,.025], stitched:[330,48,16,.055], slide:[370,100,10,.07],
  juggle:[370,58,76,.09], burn:[348,54,12,.035], hurl:[460,138,95,.18],
  slice:[326,52,17,.22], launch:[435,117,89,.13], pin:[323,42,4,.04],
  melt:[330,24,15,.06], drag:[345,-68,36,.08], lift:[365,22,54,.02],
  jolt:[210,29,15,.045], reel:[350,-107,14,.1], guard:[175,10,0,0],
};
