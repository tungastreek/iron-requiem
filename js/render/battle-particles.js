// Crisp flying debris in one instanced quad batch, with a fixed
// budget, so beam and finisher bursts never allocate a mesh per particle.
'use strict';
const BATTLE_PARTICLES = (() => {
  const budget = 384, W = 1280, H = 720, GROUND = 560;
  let renderer, scene, camera, mesh, attrs, cursor = 0, activeUntil = 0, failed = false;
  function init() {
    if (renderer) return true;
    if (failed || typeof THREE === 'undefined') return false;
    try {
      renderer = new THREE.WebGLRenderer({alpha:true,antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
      renderer.setSize(W,H,false);
      renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();failed=true;});
      scene = new THREE.Scene(); camera = new THREE.Camera();
      const quad = new THREE.PlaneGeometry(2,2), batch = new THREE.InstancedBufferGeometry();
      batch.setAttribute('position',quad.attributes.position);
      batch.setIndex(quad.index); batch.instanceCount=budget;
      attrs = {};
      for (const [key,size] of [['pOrigin',4],['pVelocity',4],['pColor',3],['pForm',2]]) {
        attrs[key] = new THREE.InstancedBufferAttribute(new Float32Array(budget*size),size);
        attrs[key].setUsage(THREE.DynamicDrawUsage); batch.setAttribute(key,attrs[key]);
      }
      const material = new THREE.ShaderMaterial({
        uniforms:{time:{value:0},view:{value:new THREE.Vector3(0,0,1)}},
        vertexShader:`
          attribute vec4 pOrigin;
          attribute vec4 pVelocity;
          attribute vec3 pColor;
          attribute vec2 pForm;
          uniform float time;
          uniform vec3 view;
          varying vec2 uvLocal;
          varying vec3 ink;
          varying float opacity;
          varying float form;
          void main() {
            float age=(time-pOrigin.z)/1000.0;
            float end=pOrigin.w;
            uvLocal=position.xy;
            ink=pColor;
            form=pForm.x;
            opacity=end>0.0 && age>=0.0 && age<end ? pow(max(0.0,1.0-age/end),1.3) : 0.0;
            vec2 v=pVelocity.xy;
            vec2 center=pOrigin.xy+v*age+vec2(sin(age*14.0+pOrigin.x)*age*9.0, pVelocity.w*age*age);
            if(center.y>${GROUND}.0) center.y=${GROUND}.0-(center.y-${GROUND}.0)*0.26;
            vec2 direction=normalize(v+vec2(0.01,0.0));
            float size=pVelocity.z;
            vec2 corner=direction*position.x*size*pForm.y+vec2(-direction.y,direction.x)*position.y*size;
            vec2 pixel=(center+corner-vec2(${W/2}.0,${H/2}.0))*view.z+view.xy;
            gl_Position=vec4(pixel.x/${W/2}.0,-pixel.y/${H/2}.0,0.0,1.0);
          }`,
        fragmentShader:`
          varying vec2 uvLocal;
          varying vec3 ink;
          varying float opacity;
          varying float form;
          void main() {
            vec2 local=abs(uvLocal);
            float edge = form < .5 ? local.x*.66+local.y*.98 :
              form < 1.5 ? max(local.x*.97,local.y*1.08) : length(local);
            float silhouette=1.0-smoothstep(.72,1.0,edge);
            float inset=1.0-smoothstep(.44,.71,edge);
            vec3 fill=mix(ink,vec3(1.0,.92,.73),inset*.43);
            gl_FragColor=vec4(fill,opacity*silhouette*.81);
          }`,
        transparent:true, blending:THREE.AdditiveBlending, depthTest:false, depthWrite:false,
      });
      mesh = new THREE.Mesh(batch,material); mesh.frustumCulled=false; scene.add(mesh);
      return true;
    } catch (error) { failed=true; console.warn('GPU particle pass unavailable',error); return false; }
  }
  function reset() {
    cursor=0; activeUntil=0;
    if (attrs) { attrs.pOrigin.array.fill(0); attrs.pOrigin.needsUpdate=true; }
  }
  function burst(x,y,dir,profile,color,time) {
    if (failed || !init()) return;
    const count = Math.min(66,Math.round(profile.count*profile.power*2.2));
    const hue = new THREE.Color(color);
    activeUntil = Math.max(activeUntil,time+1400);
    for (let i=0;i<count;i++) {
      const slot = cursor++%budget, angle = i*2.39996;
      const narrow = ['beam','rail','lance','tether'].includes(profile.family);
      const organic = ['bloom','breath','crest'].includes(profile.family);
      const pull = ['singularity','null'].includes(profile.family);
      const spread = narrow ? .37 : 1;
      const speed = 55+((i*73)%211)*profile.power, life = .32+(i%7)*.095;
      const lead=pull ? -speed*.37 : speed;
      attrs.pOrigin.setXYZW(slot,x+(pull?Math.cos(angle)*54:0),y+(pull?Math.sin(angle)*48:0),time,life);
      attrs.pVelocity.setXYZW(slot,Math.cos(angle)*lead*(pull?1:dir),Math.sin(angle)*lead*spread,2.0+(i%6)*1.15,organic?-16:32+((i*43)%85));
      attrs.pForm.setXY(slot,organic?2:i%2,narrow?3.1:1.68);
      attrs.pColor.setXYZ(slot,hue.r,hue.g,hue.b);
    }
    Object.values(attrs).forEach(attribute=>{attribute.needsUpdate=true;});
  }
  function frame(time,x,y,zoom) {
    if (failed || !renderer || time>=activeUntil) return null;
    mesh.material.uniforms.time.value=time;
    mesh.material.uniforms.view.value.set(x,y,zoom);
    renderer.render(scene,camera);
    return renderer.domElement;
  }
  function diagnostics() {
    if (!renderer) return null;
    const {render,memory} = renderer.info;
    return {...render,...memory,particleBudget:budget};
  }
  return {burst,frame,reset,diagnostics};
})();
