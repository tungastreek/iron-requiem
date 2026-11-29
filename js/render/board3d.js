// Static Three.js terrain pass. The tactical canvas draws units and input feedback
// over the same camera projection, keeping sprites upright and text legible.
'use strict';
const BOARD3D = (() => {
  const height = {m:.70, h:.26, w:-.12, f:.05, c:.10, b:.12, x:.32};
  const ashfallHeight = {m:.61,w:-.12};
  const climate = {
    urban:'#e1b691', ice:'#c5d5d6', hive:'#d98572', coast:'#acd2c5',
    space:'#adbdc7', vael:'#c7a6b8', colony:'#b9c7c7', elevator:'#e5c2a1',
  };
  let renderer, scene, camera, surface, ray, texture, snapshot, state, width, heightPx, failed = false;
  let ashfall = false, waterTime = null, drawnWaterAt = 0;
  const elevation = (x,y) => (ashfall?ashfallHeight:height)[state.rows[y]?.[x]] || 0;
  const hasRidge = (x,y) => ashfall && state.rows[y]?.[x]==='m';
  function ridgeHeight(u,v,x,y) {
    const angle=Math.atan2(v-.5,u-.5), phase=x+y*5;
    const radius=Math.hypot(u-.5,v-.5);
    const rim=.34+.043*Math.sin(angle*4+phase)+.032*Math.sin(angle*7-phase);
    const slope=Math.min(1,Math.max(0,(rim-radius)*5.1));
    const footing=Math.min(1,Math.max(0,Math.min(u,1-u,v,1-v)*8));
    return ashfallHeight.m*footing*slope*(.93+.07*Math.sin(u*15+v*13+phase));
  }
  const tileCodes = '.fcmrbwhxvas';
  const noiseGLSL = `
    float hash(vec2 p) {
      return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
    }
    float noise(vec2 p) {
      vec2 i=floor(p), f=fract(p);
      vec2 u=f*f*(3.0-2.0*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
    }
    float fractal(vec2 p) {
      return .57*noise(p)+.27*noise(p*2.07+17.)+.16*noise(p*4.11-30.);
    }
  `;

  function materialMap() {
    const data=new Uint8Array(state.w*state.h*4);
    for(let y=0;y<state.h;y++) for(let x=0;x<state.w;x++) {
      const at=(y*state.w+x)*4;
      data[at]=Math.max(0,tileCodes.indexOf(state.tile(x,y)));
      data[at+3]=255;
    }
    const tex=new THREE.DataTexture(data,state.w,state.h);
    tex.needsUpdate=true;
    return tex;
  }

  function ashMaterial() {
    const material=new THREE.ShaderMaterial({
      side:THREE.DoubleSide,vertexColors:true,
      uniforms:{
        splatMap:{value:texture}, mapSize:{value:new THREE.Vector2(state.w,state.h)},
        keyDir:{value:new THREE.Vector3(-.50,.72,-.46).normalize()}, skyGlow:{value:new THREE.Color('#e8a477')},
      },
      vertexShader:`
        varying vec3 vLand, vLandNormal;
        varying float vTone;
        void main() {
          vLand=position;
          vLandNormal=normal;
          vTone=color.r;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader:`
        varying vec3 vLand, vLandNormal;
        varying float vTone;
        uniform sampler2D splatMap;
        uniform vec2 mapSize;
        uniform vec3 keyDir, skyGlow;
        ${noiseGLSL}
        float materialAt(vec2 tile) { return texture2D(splatMap,(tile+.5)/mapSize).r*255.; }
        vec3 paint(float id,vec2 p,float wear,float grit) {
          vec3 ash=mix(vec3(.235,.226,.150),vec3(.420,.388,.250),wear);
          if (id<.5) return ash + vec3(.046,.037,.019)*(noise(p*23.)-.5);
          if (id<1.5) {
            float moss=smoothstep(.31,.72,noise(p*5.3)*.75+.25*wear);
            return mix(ash*.62,mix(vec3(.060,.170,.085),vec3(.170,.300,.140),wear),.62+.38*moss);
          }
          if (id<2.5) {
            vec2 angle=mat2(.984,-.179,.179,.984)*p;
            vec2 slabs=angle*vec2(2.35,3.72);
            vec2 seam=abs(fract(slabs)-.5);
            float joint=smoothstep(.46,.493,max(seam.x,seam.y));
            vec3 cement=mix(vec3(.215,.250,.300),vec3(.360,.395,.450),wear);
            return cement*(.86+.19*hash(floor(slabs)))*(1.-joint*.16);
          }
          if (id<3.5) {
            float strata=noise(vec2(p.x*8.,p.y*14.+vLand.y*19.));
            return mix(vec3(.19,.156,.148),vec3(.50,.405,.328),.57*wear+.43*strata);
          }
          if (id<4.5) {
            float debris=smoothstep(.36,.69,noise(p*14.));
            return mix(vec3(.330,.250,.150),vec3(.520,.400,.250),.35*wear+debris*.5);
          }
          if (id<5.5) {
            float panel=step(.984,fract(p.x*3.1+.28))*.16+step(.979,fract(p.y*1.6))*.14;
            float centerStripe=1.-smoothstep(.018,.043,abs(p.x-1.34));
            float edges=1.-smoothstep(.013,.037,min(abs(p.x-.34),abs(p.x-2.39)));
            float gap=step(.54,fract(p.y*1.15));
            return vec3(.120,.132,.150)+wear*.07-grit*.021-panel+(centerStripe*gap+edges*.46)*vec3(.24,.26,.22);
          }
          return vec3(.124,.197,.209);
        }
        void main() {
          vec2 p=vLand.xz;
          float wear=fractal(p*1.9), grit=noise(p*54.);
          vec2 j=vec2(fractal(p*4.2+12.),fractal(p*4.2-35.))-.5;
          vec2 blendP=p-.5+j*.71, from=floor(blendP);
          vec2 w=smoothstep(vec2(.20),vec2(.80),fract(blendP));
          vec3 a=mix(paint(materialAt(from),p,wear,grit),paint(materialAt(from+vec2(1.,0.)),p,wear,grit),w.x);
          vec3 b=mix(paint(materialAt(from+vec2(0.,1.)),p,wear,grit),paint(materialAt(from+1.),p,wear,grit),w.x);
          vec3 n=normalize(vLandNormal);
          vec3 stone=paint(3.,p+vec2(vLand.y*.52,0.),wear,grit);
          vec3 albedo=mix(stone,mix(a,b,w.y),smoothstep(.12,.77,n.y));
          float light=.76+.34*max(dot(n,keyDir),0.);
          float edge=clamp((mapSize.y-p.y)/mapSize.y,0.,1.);
          vec2 overshoot=max(max(-p,p-mapSize),0.);
          float border=smoothstep(.00,.58,max(overshoot.x,overshoot.y));
          vec3 dust=mix(vec3(.16,.172,.171),vec3(.34,.29,.238),wear);
          albedo=mix(albedo,dust,border*.78);
          gl_FragColor=vec4(albedo*light*vTone+skyGlow*(.025+.035*edge)+grit*.024,1.);
        }
      `
    });
    return material;
  }

  function geometry() {
    const xyz = [], uv = [], colors = [], cells = [];
    const top = [0, 2, 1, 0, 3, 2];
    const faces = [[0,1,0,-1],[1,2,1,0],[2,3,0,1],[3,0,-1,0]];
    function triangle(at, points, tint, cell) {
      for (const i of at) {
        const [x, y, z] = points[i];
        xyz.push(x, y, z); uv.push(x / state.w, 1 - z / state.h);
        colors.push(tint, tint, tint);
      }
      cells.push(cell);
    }
    for (let y = 0; y < state.h; y++) for (let x = 0; x < state.w; x++) {
      if (hasRidge(x,y)) {
        const cell={x,y}, segments=8;
        for(let i=0;i<segments;i++) for(let j=0;j<segments;j++) {
          const u=i/segments,v=j/segments, nextU=(i+1)/segments,nextV=(j+1)/segments;
          const points=[[u,v],[nextU,v],[nextU,nextV],[u,nextV]]
            .map(([u,v])=>[x+u,ridgeHeight(u,v,x,y),y+v]);
          triangle(top.slice(0,3), points, .94, cell);
          triangle(top.slice(3), points, .94, cell);
        }
        continue;
      }
      const z = elevation(x,y), cell = {x,y};
      const points = [[x,z,y],[x+1,z,y],[x+1,z,y+1],[x,z,y+1]];
      triangle(top.slice(0,3), points, 1, cell);
      triangle(top.slice(3), points, 1, cell);
      for (const [a,b,dx,dy] of faces) {
        const boundary = !state.rows[y+dy]?.[x+dx];
        const below = boundary ? (ashfall?-.05:-.64) : hasRidge(x+dx,y+dy)?0:elevation(x+dx,y+dy);
        if (z <= below) continue;
        const [ax,,az] = points[a], [bx,,bz] = points[b];
        const wall = [points[a], points[b], [bx,below,bz], [ax,below,az]];
        triangle([0,1,2], wall, boundary ? .33 : .62, cell);
        triangle([0,2,3], wall, boundary ? .24 : .49, cell);
      }
    }
    const data = new THREE.BufferGeometry();
    data.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    data.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    data.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    data.computeVertexNormals();
    return {data,cells};
  }

  function randomAt(x,y,slot=0) {
    let n=Math.imul(x+93,1640531527)^Math.imul(y+139,957689076)^Math.imul(slot+state.ch.map.seed,1475879923);
    n=Math.imul(n^(n>>>16),73244475);
    return ((n^(n>>>16))>>>0)/4294967296;
  }

  function instances(geometry,material,sites) {
    if (!sites.length) { geometry.dispose(); material.dispose(); return; }
    const mesh=new THREE.InstancedMesh(geometry,material,sites.length), transform=new THREE.Object3D(), tint=new THREE.Color();
    sites.forEach(({x,y,z,sx,sy,sz,yaw=0,pitch=0,color},i)=>{
      transform.position.set(x,y,z);
      transform.rotation.set(pitch,yaw,0);
      transform.scale.set(sx,sy,sz);
      transform.updateMatrix();
      mesh.setMatrixAt(i,transform.matrix);
      if(color) mesh.setColorAt(i,tint.set(color));
    });
    scene.add(mesh);
  }

  function ashfallProps() {
    const canopy=[], pine=[], stems=[], rock=[], shell=[], slab=[], lights=[], shadows=[];
    const leaf=['#415342','#59674d','#716b4b','#4c604b'];
    const stones=['#615347','#463f3c','#80766b','#62524a','#4a5052'];
    const siding=['#52606a','#626a66','#6e665b','#425261','#55565b'];
    for(let z=0;z<state.h;z++) for(let x=0;x<state.w;x++) {
      const code=state.tile(x,z), y=elevation(x,z);
      if (code==='f') for(let i=0;i<8;i++) {
        const ux=x+.08+randomAt(x,z,i*5)*.84, uz=z+.08+randomAt(x,z,i*5+1)*.84;
        if (Math.hypot(ux-x-.5,uz-z-.5)<.18 || randomAt(x,z,i*5+4)<.08) continue;
        const size=.17+randomAt(x,z,i*5+2)*.31, yaw=randomAt(x,z,i*5+3)*6.28;
        const conifer=(x+z+i)%4===0, color=leaf[(x+z*3+i)%leaf.length], breadth=size*(conifer?.35:.47);
        stems.push({x:ux,y:y+size*.30,z:uz,sx:size*.09,sy:size*.60,sz:size*.09,yaw,color:'#473529'});
        const crown={x:ux,y:y+size*.68,z:uz,sx:breadth,sy:size*.55,sz:breadth,yaw,color};
        (conifer?pine:canopy).push(crown);
        if (!conifer && i%3===0) canopy.push({...crown,x:ux+size*.14,y:y+size*.83,sz:breadth*.76,sx:breadth*.85,sy:size*.36,yaw:yaw+.7});
        shadows.push({x:ux+.035,y:y+.012,z:uz+.033,sx:breadth*1.25,sy:breadth,sz:1,pitch:-Math.PI/2});
      }
      if (code==='c') {
        for (let i=0;i<3;i++) {
          const v=randomAt(x,z,32+i), scale=.11+.18*v;
          const ax=x+(i===2?.68:.20)+(v-.5)*.14, az=z+(i===1?.75:.23)+(v-.5)*.16;
          const high=v>.52, tall=scale*(high?2.9:1.55), yaw=(Math.floor(v*4)+.08)*Math.PI/2;
          shell.push({x:ax,y:y+.018,z:az,sx:scale,sy:tall,sz:scale*.76,yaw,color:siding[(x+i+3*z)%siding.length]});
          const facadeZ=az+scale*.44;
          const highWindows=high?3:1;
          for(let row=0;row<highWindows;row++) for(let col=0;col<3;col++) {
            if (randomAt(x+i,z,60+row*3+col)<.57) continue;
            const shift=(col-1)*scale*.22, planar=Math.cos(yaw)*shift+Math.sin(yaw)*(facadeZ-az);
            const lateral=-Math.sin(yaw)*shift+Math.cos(yaw)*(facadeZ-az);
            lights.push({x:ax+planar,y:y+tall*(.23+row*.15),z:az+lateral,sx:scale*.065,sy:tall*.055,sz:scale*.038,yaw,
              color:row===0?'#dda571':'#8da6a2'});
          }
          shadows.push({x:ax+.08,y:y+.011,z:az+.07,sx:scale*.95,sy:scale*.68,sz:1,pitch:-Math.PI/2});
        }
      }
      const debris=code==='r'?14:code==='m'?15:code==='c'?3:2;
      for(let i=0;i<debris;i++) {
        if(code==='.'&&randomAt(x,z,141+i)<.69) continue;
        const size=code==='m'?.075+randomAt(x,z,150+i)*.17:code==='r'?.037+randomAt(x,z,150+i)*.13:.032+randomAt(x,z,150+i)*.065;
        const ax=x+.04+randomAt(x,z,181+i)*.92, az=z+.04+randomAt(x,z,214+i)*.92;
        const floor=code==='m'?ridgeHeight(ax-x,az-z,x,z):y;
        const piece={x:ax,y:floor+size*.27,z:az,sx:size,sy:size*(code==='m'?1.65:.66),sz:size*.86,
          yaw:randomAt(x,z,249+i)*6.28,pitch:randomAt(x,z,282+i)*.6,color:stones[(x*z+i)%stones.length]};
        (i%5===0 && code!=='m'?slab:rock).push(piece);
      }
    }
    const lambert=(options={})=>new THREE.MeshLambertMaterial(options);
    const crown=new THREE.IcosahedronGeometry(1,1);
    const crownPoints=crown.attributes.position;
    for(let i=0;i<crownPoints.count;i++) {
      const x=crownPoints.getX(i), y=crownPoints.getY(i), z=crownPoints.getZ(i);
      const lobe=1+.125*Math.sin(x*11+z*7)+.095*Math.sin(y*10-x*6);
      crownPoints.setXYZ(i,x*lobe,y*lobe,z*lobe);
    }
    crown.computeVertexNormals();
    const conifer=new THREE.LatheGeometry([
      new THREE.Vector2(.28,-.90),new THREE.Vector2(1,-.47),new THREE.Vector2(.67,-.47),
      new THREE.Vector2(.88,-.15),new THREE.Vector2(.54,-.15),new THREE.Vector2(.66,.18),
      new THREE.Vector2(.40,.18),new THREE.Vector2(.53,.44),new THREE.Vector2(0,1.16),
    ],7);
    const brokenWall=new THREE.Shape();
    [[-.50,0],[.50,0],[.50,.91],[.32,.91],[.32,.66],[.03,.77],[-.21,.69],[-.50,.82]].forEach(([x,y],i)=>{
      if(i) brokenWall.lineTo(x,y); else brokenWall.moveTo(x,y);
    });
    brokenWall.closePath();
    const ruins=new THREE.ExtrudeGeometry(brokenWall,{depth:.92,bevelEnabled:true,bevelSegments:1,bevelThickness:.045,bevelSize:.045}).translate(0,0,-.46);
    instances(new THREE.CircleGeometry(1,9),new THREE.MeshBasicMaterial({color:'#111519',transparent:true,opacity:.29,depthWrite:false}),shadows);
    instances(new THREE.CylinderGeometry(.53,.93,1,5),lambert(),stems);
    instances(crown,lambert(),canopy);
    instances(conifer,lambert(),pine);
    instances(ruins,lambert(),shell);
    instances(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial(),lights);
    const rockGeometry=new THREE.IcosahedronGeometry(.82,1);
    const rockPoints=rockGeometry.attributes.position;
    for(let i=0;i<rockPoints.count;i++) {
      const x=rockPoints.getX(i),y=rockPoints.getY(i),z=rockPoints.getZ(i);
      const facet=.91+.17*Math.sin(x*19+y*23+z*4);
      rockPoints.setXYZ(i,x*facet,y*facet,z*facet);
    }
    rockGeometry.computeVertexNormals();
    instances(rockGeometry,lambert({flatShading:true}),rock);
    instances(new THREE.BoxGeometry(1,.74,.96),lambert(),slab);
  }

  function terraceGeometry(outline,level,depth) {
    const path=new THREE.Shape();
    outline.forEach(([x,z],i)=>i?path.lineTo(x,-z):path.moveTo(x,-z));
    path.closePath();
    const g=depth>0 ? new THREE.ExtrudeGeometry(path,{depth,bevelEnabled:true,bevelSize:.12,bevelThickness:.09,bevelSegments:1})
      : new THREE.ShapeGeometry(path);
    g.rotateX(-Math.PI/2);
    g.translate(0,level-depth,0);
    return g;
  }

  function waterSurface(outlines,level) {
    const paths=outlines.map(outline=>{
      const path=new THREE.Shape();
      outline.forEach(([x,z],i)=>i?path.lineTo(x,-z):path.moveTo(x,-z));
      path.closePath();
      return path;
    });
    if (!paths.length) return;
    const geometry=new THREE.ShapeGeometry(paths,1).rotateX(-Math.PI/2).translate(0,level,0);
    waterTime={value:0};
    const material=new THREE.ShaderMaterial({
      uniforms:{time:waterTime, highWater:{value:ashfall?1:0}},
      vertexShader:`
        varying vec3 world;
        void main() { world=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
      `,
      fragmentShader:`
        varying vec3 world;
        uniform float time,highWater;
        ${noiseGLSL}
        void main() {
          vec2 p=world.xz;
          float ripple=fractal(vec2(p.x*3.+time*.62,p.y*15.-time*.40));
          float reflect=pow(max(0.,sin(p.y*26.+p.x*.7+ripple*3.-time*.85)),7.)*(.32+.68*ripple);
          float shore=clamp(1.-abs(p.y+1.0)*3.1,0.,1.)*highWater;
          float foam=smoothstep(.39,.69,ripple)*shore;
          vec3 depth=mix(vec3(.046,.105,.145),vec3(.172,.269,.272),ripple);
          vec3 light=vec3(.75,.43,.25)*reflect*.22;
          gl_FragColor=vec4(depth+light+foam*vec3(.18,.25,.22),1.);
        }
      `,
    });
    scene.add(new THREE.Mesh(geometry,material));
  }

  function addAshfallDiorama() {
    const w=state.w, h=state.h;
    const outline=[[-.84,.65],[-.68,-.64],[-.17,-.99],[w-.30,-.92],[w+.55,-.68],[w+.84,.55],
      [w+.72,h-.08],[w+.17,h+.56],[.12,h+.62],[-.72,h+.24]];
    const deckOutline=[[-.88,.55],[-.84,-.91],[-.18,-1.54],[1.74,-1.89],[w-1.23,-1.82],[w+.64,-1.40],
      [w+.84,.55],[w+.72,h-.08],[w+.17,h+.56],[.12,h+.62],[-.72,h+.24]];
    const deck=new THREE.Mesh(terraceGeometry(deckOutline,-.155,.42),
      new THREE.MeshLambertMaterial({color:'#303b42'}));
    scene.add(deck);
    const apronGeometry=terraceGeometry(outline,-.048,0);
    const tints=new Float32Array(apronGeometry.attributes.position.count*3).fill(.9);
    apronGeometry.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
    const apron=new THREE.Mesh(apronGeometry,surface.material);
    scene.add(apron);
    waterSurface([[[-.23,-1.10],[.55,-1.48],[2.70,-1.63],[w-3.10,-1.39],[w-.53,-1.63],[w+.52,-1.22],
      [w+.22,-.92],[w-2.25,-.94],[3.30,-.92],[1.30,-.98]]],-.057);
    ashfallProps();
  }

  function addWaterTiles() {
    const outlines=[];
    for(let y=0;y<state.h;y++) for(let x=0;x<state.w;x++) {
      if(state.tile(x,y)==='w') outlines.push([[x,y],[x+1,y],[x+1,y+1],[x,y+1]]);
    }
    waterSurface(outlines,height.w+.006);
  }

  function addProjectedGrid() {
    const segments=[];
    for (let y=0;y<state.h;y++) for(let x=0;x<state.w;x++) {
      const level=(hasRidge(x,y)?0:elevation(x,y))+.009;
      if (!x || level>elevation(x-1,y)+.01)
        segments.push(x,level,y,x,level,y+1);
      if (!y || level>elevation(x,y-1)+.01)
        segments.push(x,level,y,x+1,level,y);
      segments.push(x+1,level,y,x+1,level,y+1,x,level,y+1,x+1,level,y+1);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(segments,3));
    // The grid is information (Sakurai: the map is a game screen too). Subtle but countable.
    scene.add(new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:'#e6ece6',transparent:true,opacity:.22,depthWrite:false})));
  }

  function addDetails() {
    const seed = state.ch.map.seed, pick = (x,y)=>((x*91 + y*137 + seed*83) % 997)/997;
    const groups = {
      f:{geometry:new THREE.ConeGeometry(.16,.35,5), colors:['#495a55','#697972','#889589'], z:.16},
      b:{geometry:new THREE.CylinderGeometry(.065,.10,.28,5),colors:['#ba684c','#9ec8bd'],z:.14},
      h:{geometry:new THREE.ConeGeometry(.13,.38,5),colors:['#a56e90','#7e3c78','#d7c361'],z:.18},
      v:{geometry:new THREE.OctahedronGeometry(.115),colors:['#bca8fb','#a99eef','#cdebff'],z:.19},
      a:{geometry:new THREE.DodecahedronGeometry(.12,0), colors:['#5b596a','#637087'],z:.1},
    };
    const temp = new THREE.Object3D(), tint = new THREE.Color();
    for (const [tile,g] of Object.entries(groups)) {
      const sites = [];
      for (let y=0;y<state.h;y++) for (let x=0;x<state.w;x++) {
        const k=pick(x,y);
        if (state.tile(x,y)===tile && k<.48) sites.push([x,y,k]);
      }
      if (!sites.length) { g.geometry.dispose(); continue; }
      const mesh = new THREE.InstancedMesh(g.geometry,new THREE.MeshLambertMaterial(),sites.length);
      sites.forEach(([x,y,k],i)=>{
        temp.position.set(x+.18+k*.2,elevation(x,y)+g.z,y+.20);
        temp.rotation.set(0,k*13,0); temp.scale.setScalar(.8+k*.72); temp.updateMatrix();
        mesh.setMatrixAt(i,temp.matrix);
        mesh.setColorAt(i,tint.set(g.colors[i%g.colors.length]));
      });
      scene.add(mesh);
    }
  }

  function addTerrainStructures() {
    const theme = state.ch.map.theme;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(state.w+.16,.20,state.h+.16),
      new THREE.MeshLambertMaterial({color:'#172736'}));
    deck.position.set(state.w/2,-.69,state.h/2);
    scene.add(deck);
    const part = new THREE.Object3D();

    const sites = [];
    for (let y=0; y<state.h; y++) for (let x=0; x<state.w; x++) {
      if (state.tile(x,y) === 'c' && (x*7+y*13+state.ch.map.seed)%5 < 2) sites.push([x,y]);
    }
    if (!sites.length) return;
    // Low-profile service blocks leave the centre of the tile free for tokens.
    const footing = new THREE.InstancedMesh(new THREE.BoxGeometry(.25,.22,.26),
      new THREE.MeshLambertMaterial({color:'#53667b'}),sites.length);
    const cap = new THREE.InstancedMesh(new THREE.BoxGeometry(.29,.055,.30),
      new THREE.MeshLambertMaterial({color:climate[theme] || '#b3cbd9'}),sites.length);
    part.rotation.y = 0;
    sites.forEach(([x,y],i)=>{
      const level = elevation(x,y);
      part.position.set(x+.22,level+.11,y+.24);
      part.updateMatrix(); footing.setMatrixAt(i,part.matrix);
      part.position.y += .12;
      part.updateMatrix(); cap.setMatrixAt(i,part.matrix);
    });
    scene.add(footing,cap);
  }

  const gridOn = () => typeof SAVE === 'undefined' || SAVE.settings?.grid !== false;
  let slowRedraws = 0;
  function build(map, painted, W, H) {
    if (failed || !W || !H) return false;
    try {
      if (!renderer) {
        renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, preserveDrawingBuffer:true, powerPreference:'low-power'});
        ray = new THREE.Raycaster();
        snapshot = document.createElement('canvas');
        renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); failed = true; if (MAP.state) MAP.resize(); });
      }
      state = map; width = W; heightPx = H;
      ashfall = map.ch.num==='01' && map.theme==='urban';
      waterTime = null; drawnWaterAt = 0; slowRedraws = 0;
      const resolution = Math.min(QUALITY.dpr, 1600 / Math.max(W, H));
      renderer.setPixelRatio(resolution); renderer.setSize(W,H,false);
      scene?.traverse(object=>{object.geometry?.dispose(); object.material?.dispose(); object.dispose?.();});
      texture?.dispose();
      scene = new THREE.Scene();
      texture = ashfall ? materialMap() : new THREE.CanvasTexture(painted);
      if (!ashfall) texture.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
      const {data,cells} = geometry();
      const land=ashfall ? ashMaterial() : new THREE.MeshLambertMaterial({map:texture,vertexColors:true,side:THREE.DoubleSide});
      surface = new THREE.Mesh(data,land);
      surface.userData.cells = cells;
      scene.add(surface);
      if (ashfall) {
        scene.add(new THREE.HemisphereLight('#d1c6b8','#333949',.9));
        addAshfallDiorama();
        if (gridOn()) addProjectedGrid();
      } else {
        scene.add(new THREE.AmbientLight('#e8e4d7',.97));
        addTerrainStructures();
        addDetails();
        addWaterTiles();
        if (gridOn()) addProjectedGrid();
      }
      const key=new THREE.DirectionalLight(ashfall?'#ffc193':climate[map.theme]||'#dcccaa',ashfall?1.03:.34);
      key.position.set(-5,ashfall?7:10,-4);
      scene.add(key);
      camera = new THREE.PerspectiveCamera(27,W/H,.1,10000);
      const target = new THREE.Vector3(map.w/2,.02,map.h/2);
      const angle = 57*Math.PI/180, relative = new THREE.Vector3(0,Math.sin(angle),Math.cos(angle));
      const corners = ashfall ? [[-.70,-1.33],[map.w+.70,-1.33],[-.70,map.h+.58],[map.w+.70,map.h+.58]]
        : [[0,0],[map.w,0],[0,map.h],[map.w,map.h]];
      let distance = Math.max(map.h,map.w / camera.aspect) * 2.2;
      for (let i=0;i<3;i++) {
        camera.position.copy(target).addScaledVector(relative,distance); camera.lookAt(target); camera.updateMatrixWorld();
        const edges = corners.flatMap(([x,z])=>[-.64,.7].map(y=>new THREE.Vector3(x,y,z).project(camera)));
        distance *= Math.max(...edges.map(v=>Math.max(Math.abs(v.x)/.94,Math.abs(v.y)/.83)));
      }
      snapshot.width = renderer.domElement.width; snapshot.height = renderer.domElement.height;
      drawSnapshot();
      return true;
    } catch (error) {
      failed = true;
      console.warn('Terrain rendering switched to 2D',error);
      return false;
    }
  }

  function drawSnapshot() {
    renderer.render(scene,camera);
    const c=snapshot.getContext('2d');
    c.clearRect(0,0,snapshot.width,snapshot.height);
    c.drawImage(renderer.domElement,0,0);
  }

  function update(t, motion) {
    if (!waterTime || !motion || failed || t-drawnWaterAt<.16) return;
    drawnWaterAt=t;
    waterTime.value=t;
    const started=performance.now();
    drawSnapshot();
    // Each water frame re-renders the whole diorama; freeze it on slow GPUs.
    if (performance.now()-started>12 && ++slowRedraws>=2) waterTime=null;
  }

  function project(x,y,tileX = Math.floor(x),tileY = Math.floor(y)) {
    const level=hasRidge(tileX,tileY)?ridgeHeight(x-tileX,y-tileY,tileX,tileY):elevation(tileX,tileY);
    const v = new THREE.Vector3(x,level+.012,y).project(camera);
    return [(v.x+1)*width/2,(1-v.y)*heightPx/2];
  }
  function pick(x,y) {
    ray.setFromCamera({x:2*x/width-1,y:1-2*y/heightPx},camera);
    const hit = ray.intersectObject(surface,false)[0];
    return hit ? surface.userData.cells[hit.faceIndex] : null;
  }
  function diagnostics() {
    if (!renderer) return null;
    const {render,memory} = renderer.info;
    return {...render,...memory,pixelRatio:renderer.getPixelRatio(),preset:ashfall?'ashfall-dusk':'standard'};
  }
  return {build, update, project, pick, diagnostics, get image(){return snapshot;}};
})();
