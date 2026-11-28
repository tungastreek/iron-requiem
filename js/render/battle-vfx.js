// Three.js combat layer. Uses real mesh depth and HDR light for the painted battle stage.
'use strict';
const BATTLE_VFX = (() => {
  const W = 1280, H = 720, DEPTH_W = 960, DEPTH_H = 540, POOL = 32;
  const DARK = '#191625';
  const extent = (c,lo,hi) => Math.max(lo,Math.min(hi,c));
  const smooth = t => t*t*(3-2*t);
  const travelFamilies = new Set(['bolt','repeat','beam','lance','rail','tether','fork']);
  let gl, stage, camera, depthStage, composite, quadCamera, full, down, blur;
  let depth, hdr, bloomA, bloomB, base, shapes, meshes, proxies;
  let failed = false, using = false, count = 0, optical = 0, shockX = .5, shockY = .5;
  let zoom = 1, shakeX = 0, shakeY = 0;
  let diagnostics = { geometry:0, actors:0, bloom:0 };

  // Deterministic stage description shared by the mesh renderer and logic tests.
  // Coordinates use battle pixels and a camera-facing depth axis.
  function layout(emit,phase,p,k,x,y,tx,ty,ground) {
    if (![k,x,y,tx,ty,p.power].every(Number.isFinite) || k<0 || k>=1 || p.power<=0) return;
    const family = p.family, tone = p.ink || '#b8def1', core = p.core || '#f0f9ff', mass = extent(p.power,.35,1.75);
    const dx = tx-x, dy = ty-y, angle = Math.atan2(-dy,dx);
    const fade = 1-k, sprint = smooth(k), snap = 1-(1-k)**8;
    const scatter = i => ((i*313+(p.seed||0)%997+997)%997)/997;
    const ball = (mx,my,z,size,opacity=1,heat=2.3,ink=tone) =>
      emit('gem',mx,my,z,size,size,size,angle,k*5,ink,opacity,heat);
    const segment = (ax,ay,bx,by,width,z=35,heat=1.9,opacity=.95,ink=tone) => {
      emit('shaft',(ax+bx)*.5,(ay+by)*.5,z,Math.hypot(bx-ax,by-ay),width,width,
        Math.atan2(ay-by,bx-ax),0,ink,opacity,heat);
    };
    if (phase==='charge') {
      const charge = Math.sin(Math.PI*Math.min(.99,k*1.07)), large = p.heavy || family==='rail' || family==='singularity';
      const radius = (18+37*k)*mass;
      if (travelFamilies.has(family)) {
        const gates = large ? 3 : 2;
        for (let i=0;i<gates;i++) {
          const s = (22+i*14)*(1-.4*k)*mass;
          emit('gate',x+Math.cos(angle)*(12+i*16),y-Math.sin(angle)*(12+i*16),30+i*8,
            s,s,s,angle,Math.PI/2+i*.4,tone,charge*.87,1.55+i*.45);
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
      ball(x,y,38,7+radius*.23,charge,2.75,large?core:tone);
      return;
    }
    if (phase==='travel') {
      const lead = family==='rail' || family==='lance' || family==='beam' ? 1-(1-k)**3 : sprint;
      const px = x+dx*lead, py = y+dy*lead;
      if (family==='beam' || family==='lance' || family==='rail') {
        const width = (family==='lance'?18:family==='rail'?3.5:8)*mass;
        const tail = family==='rail' ? Math.max(0,lead-.56-k*.16) : 0;
        const ax=x+dx*tail, ay=y+dy*tail;
        segment(ax,ay,px,py,width*1.95,26,1.48,.69*fade,tone);
        segment(ax,ay,px,py,width,36,3.9,.96*fade,core);
        if (family==='rail') {
          for(let i=1;i<=4;i++) {
            const u = i*.16;
            if (u>lead) break;
            emit('gate',x+dx*u,y+dy*u,39,1+width*3,22+11*k,20+8*k,angle,1.1,tone,fade*.82,2.1);
          }
        } else {
          for(let i=0;i<4;i++) {
            const u=lead*i/4, v=lead*(i+1)/4, wave=Math.sin(i*1.58-k*15)*width*1.6;
            segment(x+dx*u,y+dy*u-wave,x+dx*v,y+dy*v+wave,width*.23,44,1.98,fade*.8,tone);
          }
        }
        return;
      }
      if (family==='fork' || family==='tether') {
        let ax=x, ay=y;
        for(let i=1;i<=8;i++) {
          const u=lead*i/8, bow=Math.sin(u*Math.PI)*mass;
          const bx=x+dx*u, by=y+dy*u+(family==='tether'?28*bow:(scatter(i+Math.floor(k*10))-0.5)*70*bow);
          segment(ax,ay,bx,by,(family==='tether'?4.8:3.4)*mass,31+8*(i%2),family==='tether'?1.46:3.65,fade,tone);
          ax=bx; ay=by;
        }
        ball(ax,ay,47,10*mass,fade,2.9);
        return;
      }
      if (family==='salvo' || family==='drone' || family==='repeat' || family==='bolt') {
        const n=family==='salvo'?Math.min(7,p.burst||5):family==='drone'?4:3;
        for(let i=0;i<n;i++) {
          const u=smooth(extent(k*(1+.1*i)-i*.022,0,1)), cross=Math.sin(Math.PI*u);
          const loft = (family==='salvo'?50+i*17:family==='drone'?i*13-25:i*8-8)*cross;
          const mx=x+dx*u, my=y+dy*u-loft, z=24+(i-n/2)*23;
          const size = (family==='salvo'?29:family==='drone'?15:18)*mass;
          emit(family==='drone'?'chip':'cone',mx,my,z,size,size*.30,size*.30,angle,i*.7,tone,1,2.4);
          const trail=Math.max(0,u-.09);
          segment(x+dx*trail,y+dy*trail-loft*.88,mx,my,3.3*mass,z-6,1.4,.69,tone);
        }
        return;
      }
      if (family==='edge' || family==='crosscut' || family==='auger') {
        const radius = (41+104*snap)*mass;
        emit(family==='auger'?'drill':'blade',px,py,42,radius,radius,radius,
          angle+(family==='crosscut'?-1.05:0)+k*1.2,.42+k*.78,tone,fade*.94,2.15);
        if (family==='crosscut') emit('blade',px+dx*.035,py,54,radius*.71,radius*.71,radius*.71,
          angle-1.63-k,.8,core,fade*.82,2.85);
        return;
      }
      if (family==='chorus' || family==='scan' || family==='crest' || family==='bloom') {
        const n=family==='chorus'?7:5;
        for(let i=0;i<n;i++) {
          const u=lead*(i+1)/n, rise=(12+i*10)*Math.sin(Math.PI*k);
          const mx=x+dx*u, my=y+dy*u;
          emit(family==='bloom'?'gem':family==='crest'?'blade':'shard',mx,my-rise,26+i*7,10+rise*.2,19+rise,9+rise*.2,
            family==='scan'?.3:0,i*.65,tone,fade*.85,1.9);
        }
        return;
      }
      if (family==='singularity' || family==='null') {
        const size = (16+22*snap)*mass;
        ball(px,py,41,size,1,0,DARK);
        emit('disk',px,py,33,2.4*size,2.4*size,2.4*size,angle+.22,k*4,tone,.86,2.8);
        return;
      }
      // Plasma, a siege shell, a rocket knuckle and breath are heavier than a pulse bolt.
      const size=(family==='plasma'?40:family==='shell'?32:25)*mass;
      emit(family==='knuckle'?'block':family==='breath'?'dome':'gem',px,py,44,size,size*.70,size*.72,angle,k*3,tone,1,2.65);
      segment(x+dx*Math.max(0,lead-.20),y+dy*Math.max(0,lead-.20),px,py,size*.23,30,2.3,.77,tone);
      return;
    }
    if (phase!=='impact') return;
    const size = (24+97*snap)*mass;
    if (family==='shield') {
      emit('dome',x,y,52,size*1.36,size*1.36,size*1.36,angle+.12,1.11,tone,fade*.76,1.65);
      emit('dome',x,y,35,size*1.16,size*1.16,size*1.16,angle+.22,1.13,core,fade*fade*.52,2.5);
    } else if (family==='singularity' || family==='null') {
      ball(x,y,44,size*.50,Math.sqrt(fade),0,DARK);
      emit('disk',x,y,32,size*1.09,size*1.09,size*1.09,.34+k*.8,.96+k*3,tone,fade,2.9);
      emit('disk',x,y,-14,size*1.52,size*1.52,size*1.52,-.42,1.19+k*3,tone,fade*.50,2.4);
    } else if (family==='edge' || family==='crosscut' || family==='auger') {
      emit('blade',x,y,51,size*1.44,size*1.44,size*1.44,angle+.52+k,.7,tone,fade,2.6);
      emit('blade',x,y,60,size*.81,size*.81,size*.81,angle-1.12-k*.5,.45,core,fade*fade,3.1);
    } else if (family==='chorus' || family==='bloom' || family==='scan') {
      for(let i=0;i<6;i++) {
        const a = i*Math.PI/3+k;
        const up=(25+82*snap)*mass, dx=Math.cos(a)*size*.70, dz=Math.sin(a)*size*.49;
        emit(family==='bloom'?'gem':'shard',x+dx,y-up*(.18+scatter(i)*.75),dz+29,10+mass*8,up*.65,20,
          (i-2.5)*.21,i*.57,tone,fade*(.62+.3*scatter(i+2)),1.45+1.5*scatter(i+5));
      }
    } else if (family==='rail' || family==='lance' || family==='beam') {
      const flare=Math.sin(Math.PI*extent(k*3,0,1));
      segment(x-size*.9,y+size*.21,x+size*.75,y-size*.2,(5+12*flare)*mass,45,3.1,fade*.92,core);
      emit('disk',x,y,22,size*.75,size*.75,size*.75,angle,1.1+k*.53,tone,fade*.67,2.02);
    } else {
      ball(x,y,45,size*.42,fade*fade,3.45, family==='plasma' ? tone : core);
      emit('dome',x,y+9,29,size*.90,size*.90,size*.90,angle,1.4,tone,fade*.72,1.8);
    }
    for (let i=0;i<(p.heavy?8:5);i++) {
      const a = scatter(i+4)*Math.PI*2;
      const r = size*(.2+scatter(i+70))*(.55+k*.68);
      const mx = x+Math.cos(a)*r, my=y+Math.sin(a)*r*.75+42*k*k;
      emit('chip',mx,Number.isFinite(ground)?Math.min(ground,my):my,((i%3)-1)*40+35,
        (4+scatter(i+16)*12)*mass,2+5*fade,4,a,k*7,tone,fade*.89,1.95);
    }
    if (Number.isFinite(ground) && (p.heavy || ['shell','salvo','plasma','knuckle'].includes(family))) {
      emit('disk',x,ground-2,6,size*1.30,size*1.30,size*1.30,.05,1.27+k*.13,tone,fade*.46,1.15);
      for(let i=0;i<4;i++) {
        emit('smoke',x+(i-1.5)*size*.39,ground-6-k*(27+i*6),14+i*11,size*.48,size*.48,size*.48,
          0,k+i*.7,'#75646b',Math.sin(Math.PI*k)*.39,0);
      }
    }
  }

  function buildRibbon() {
    const xyz=[], uv=[], indices=[];
    for(let i=0;i<=36;i++) {
      const t=i/36,a=-1.24+2.87*t;
      const taper=Math.sin(Math.PI*t)**.68;
      for(const side of [-1,1]) {
        const r=.62+side*taper*.21, z=.28*t+.20*side*taper;
        xyz.push(Math.cos(a)*r,Math.sin(a)*r,z); uv.push(t,(side+1)*.5);
      }
      if(i) {const n=i*2; indices.push(n-2,n,n-1,n-1,n,n+1);}
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    return geometry;
  }
  const meshVertex = `
    varying vec3 vNormal; varying vec2 vUV;
    void main() {
      vNormal = normalize(normalMatrix * normal + vec3(.00001));
      vUV = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
    }`;
  const meshFragment = `
    varying vec3 vNormal; varying vec2 vUV;
    uniform sampler2D uDepth; uniform vec2 uResolution; uniform vec3 uInk, uRim;
    uniform float uCoverage, uHeat, uSmoke;
    void main() {
      float opaqueDepth = texture2D(uDepth,gl_FragCoord.xy/uResolution).r;
      float separation = (opaqueDepth-gl_FragCoord.z)*1599.0;
      if (separation < -1.1) discard;
      float edge = clamp(1.0-abs(separation)/12.0,0.0,1.0);
      float front = abs(vNormal.z);
      float lit = .34+.66*max(.0,dot(normalize(vNormal+vec3(.0001)),vec3(.36,.58,.73)));
      float glow = uHeat*(.50+.50*front);
      float silhouette = smoothstep(.12,.69,front);
      vec3 tone = mix(uRim*(.5+lit), uInk*(lit+glow), silhouette);
      tone += uInk*glow*edge*.24;
      float alpha = uCoverage*mix(1.0,smoothstep(0.0,14.0,separation)*pow(max(.0001,front),1.85),uSmoke);
      gl_FragColor = vec4(tone,alpha);
    }`;
  const quadVertex = 'varying vec2 vUV; void main(){vUV=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
  const bloomFragment = `
    varying vec2 vUV; uniform sampler2D uImage; uniform vec2 uStep; uniform float uThreshold;
    vec3 tap(vec2 p){
      vec3 c=texture2D(uImage,p).rgb; float peak=max(max(c.r,c.g),c.b);
      return c*mix(1.0,smoothstep(1.05,2.2,peak),uThreshold);
    }
    void main(){
      vec3 c=tap(vUV)*.32+(tap(vUV+uStep)+tap(vUV-uStep))*.23;
      c+=(tap(vUV+uStep*2.35)+tap(vUV-uStep*2.35))*.11;
      gl_FragColor=vec4(c,1.0);
    }`;
  const compositeFragment = `
    varying vec2 vUV; uniform sampler2D uPaper,uEffect,uBloom;
    uniform vec2 uShock; uniform float uOptical, uWave;
    void main(){
      vec2 d=vUV-uShock;
      float r=length(d*vec2(1.78,1.0));
      float delta=(r-uWave)*37.0;
      float wave=exp(-delta*delta);
      vec2 uv=clamp(vUV+d*wave*uOptical*(1.0-min(1.0,r)),vec2(.001),vec2(.999));
      vec3 paper=texture2D(uPaper,uv).rgb;
      vec4 layer=texture2D(uEffect,vUV);
      vec3 light=texture2D(uBloom,vUV).rgb*.31;
      vec3 colour=paper*(1.0-layer.a) + (1.0-exp(-layer.rgb*1.17)) + (1.0-exp(-light));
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
      gl.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();failed=true;});
      stage=new THREE.Scene(); depthStage=new THREE.Scene(); composite=new THREE.Scene();
      camera=new THREE.OrthographicCamera(-W/2,W/2,H/2,-H/2,1,1600);
      camera.position.z=800; quadCamera=new THREE.Camera();
      depth=target(DEPTH_W,DEPTH_H,THREE.UnsignedByteType,true);
      depth.depthTexture=new THREE.DepthTexture(DEPTH_W,DEPTH_H,THREE.UnsignedIntType);
      hdr=target(DEPTH_W,DEPTH_H,THREE.HalfFloatType,true);
      bloomA=target(DEPTH_W/2,DEPTH_H/2,THREE.HalfFloatType);
      bloomB=target(DEPTH_W/2,DEPTH_H/2,THREE.HalfFloatType);
      shapes={
        gem:new THREE.IcosahedronGeometry(.56,1), chip:new THREE.OctahedronGeometry(.62,0),
        shaft:new THREE.CylinderGeometry(.48,.35,1,10,1).rotateZ(-Math.PI/2),
        cone:new THREE.ConeGeometry(.56,1,8).rotateZ(-Math.PI/2),
        drill:new THREE.ConeGeometry(.58,1.52,12).rotateZ(-Math.PI/2), block:new THREE.BoxGeometry(.95,.75,.75),
        gate:new THREE.TorusGeometry(.48,.055,6,4), disk:new THREE.TorusGeometry(.54,.066,8,48),
        dome:new THREE.SphereGeometry(.57,10,6,0,Math.PI*2,0,Math.PI*.57),
        smoke:new THREE.IcosahedronGeometry(.6,2), shard:new THREE.ConeGeometry(.48,1.45,5),
        blade:buildRibbon(),
      };
      meshes=Array.from({length:POOL},()=>{
        const material=new THREE.ShaderMaterial({
          vertexShader:meshVertex,fragmentShader:meshFragment,side:THREE.DoubleSide,
          transparent:true,depthWrite:true,uniforms:{
            uDepth:{value:depth.depthTexture},uResolution:{value:new THREE.Vector2(DEPTH_W,DEPTH_H)},
            uInk:{value:new THREE.Color()},uRim:{value:new THREE.Color()},uCoverage:{value:0},uHeat:{value:0},uSmoke:{value:0}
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
      base=new THREE.CanvasTexture(gl.domElement);
      base.generateMipmaps=false; base.minFilter=THREE.LinearFilter;
      full=new THREE.ShaderMaterial({
        vertexShader:quadVertex,fragmentShader:compositeFragment,depthTest:false,depthWrite:false,
        uniforms:{
          uPaper:{value:base},uEffect:{value:hdr.texture},uBloom:{value:bloomB.texture},
          uShock:{value:new THREE.Vector2(.5,.5)},uOptical:{value:0},uWave:{value:.03}
        },
      });
      const bloomMaterial=(image,x,y,threshold)=>new THREE.ShaderMaterial({
        vertexShader:quadVertex,fragmentShader:bloomFragment,depthTest:false,depthWrite:false,
        uniforms:{uImage:{value:image},uStep:{value:new THREE.Vector2(x,y)},uThreshold:{value:threshold}}
      });
      down=bloomMaterial(hdr.texture,1.8/DEPTH_W,0,1);
      blur=bloomMaterial(bloomA.texture,0,3.1/DEPTH_H,0);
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
  function begin(enabled,sx,sy,z) {
    using=!!enabled && !failed;
    zoom=z; shakeX=sx; shakeY=sy;
    count=0; optical=0;
    if (meshes) for(const mesh of meshes) mesh.visible=false;
    if (proxies) for(const p of proxies) p.mesh.visible=false;
  }
  function place(mesh,x,y,z) {
    mesh.position.set((x-W*.5)*zoom+shakeX,(H*.5-y)*zoom-shakeY,z);
  }
  let activeRim = DARK;
  function emit(kind,x,y,z,w,h,d,turn,tilt,ink,opacity,heat) {
    if (count>=POOL || opacity<.025 || w<.01 || h<.01 || d<.01) return;
    const mesh=meshes[count++];
    mesh.geometry=shapes[kind];
    place(mesh,x,y,z);
    mesh.scale.set(w*zoom,h*zoom,d*zoom);
    mesh.rotation.set(tilt,kind==='chip'?.52:0,turn,'ZYX');
    const u=mesh.material.uniforms;
    u.uInk.value.set(ink); u.uRim.value.set(activeRim); u.uHeat.value=heat; u.uCoverage.value=extent(opacity,0,1); u.uSmoke.value=kind==='smoke'?1:0;
    mesh.material.depthWrite=kind!=='smoke';
    mesh.visible=true;
  }
  function queue(phase,p,k,from,to,ground) {
    if (!using || !init()) return false;
    activeRim = p.rim || DARK;
    layout(emit,phase,p,k,from[0],from[1],to[0],to[1],ground);
    if (phase==='impact' && (p.heavy || p.family==='singularity' || p.family==='rail')) {
      const shock=(p.family==='singularity'?.42:.29)*(1-k)**3;
      if (shock>optical) {
        optical=shock;
        shockX=((from[0]-W*.5)*zoom+shakeX+W*.5)/W;
        shockY=((H*.5-from[1])*zoom-shakeY+H*.5)/H;
        full.uniforms.uWave.value=.028+k*.23;
      }
    }
    return true;
  }
  function render(canvas,actors) {
    if (!using || !gl || !count || failed) return null;
    let actorCount=0;
    try {
      for(const key of ['L','R','S']) {
        const a=actors[key], ink=a?.depthInk;
        if (!a?.visible || a.alpha<.5 || !ink?.frame) continue;
        const {mesh,tex}=proxies[actorCount++];
        if(tex.image!==ink.frame) { tex.image=ink.frame; tex.needsUpdate=true; }
        const tilt = ink.tilt || 0;
        place(mesh,a.x+a.ox-Math.sin(tilt)*ink.centerY,a.y+a.oy+Math.cos(tilt)*ink.centerY,0);
        mesh.rotation.z = -tilt;
        mesh.scale.set(ink.width*zoom*ink.flip,ink.height*zoom,1);
        mesh.visible=true;
      }
      // The effect stage is never rendered into the target it samples.
      gl.setRenderTarget(depth); gl.render(depthStage,camera);
      gl.setRenderTarget(hdr); gl.render(stage,camera);
      const quad=composite.children[0];
      quad.material=down; gl.setRenderTarget(bloomA); gl.render(composite,quadCamera);
      quad.material=blur; gl.setRenderTarget(bloomB); gl.render(composite,quadCamera);
      base.image=canvas; base.needsUpdate=true;
      full.uniforms.uShock.value.set(shockX,shockY);
      full.uniforms.uOptical.value=optical;
      quad.material=full; gl.setRenderTarget(null); gl.render(composite,quadCamera);
      diagnostics={geometry:count,actors:actorCount,bloom:3};
      return gl.domElement;
    } catch(error) {
      failed=true;
      gl.setRenderTarget(null);
      console.warn('Switched to Canvas combat effects',error);
      return null;
    }
  }
  return {begin,queue,render,layout,diagnostics:()=>({...diagnostics,limit:POOL,hardware:!!gl&&!failed})};
})();
