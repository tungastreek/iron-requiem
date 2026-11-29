// ===== Battle animation scene: actors, VFX (bloom, particles, beams), cut-ins =====
'use strict';
const SCENE = (() => {
  const W = 1280, H = 720, GROUND = 560;
  let cv, ctx, ecv, ectx, bcv, bctx, raf = 0, use3D = false, bgCv = null, bgCtx = null;
  let now = 0, fxNow = 0, last = 0, timeScale = 1, hitstop = 0, running = false, skipAll = false;
  let cameraMode = 'full';
  let shake = 0, bgOff = 0, bgKey = 'sky', lastShock = -Infinity, visualClock = 0;
  let activeShot = null, frameError = null, screenX = 0, screenY = 0, screenZoom = 1;
  const sampledShot = { camera:[.5,0,1], actor:[0,0,0], plateMix:0 };
  const sampledReaction = { x:0, y:0, tilt:0, squash:1 };
  const shotFrame={x:0,y:0,zoom:1};
  const parts = [], fxs = [], tweens = [], waiters = [], texts = [];
  let actors = {}; let cut = null; let banner = null; let weaponTitle = null;
  const reducedMotion = ()=>typeof QUALITY !== 'undefined' && QUALITY.reducedMotion;

  function init() {
    cv = document.getElementById('battleCanvas'); ctx = cv.getContext('2d');
    cv.width = W; cv.height = H;
    ecv = document.createElement('canvas'); ecv.width = W; ecv.height = H; ectx = ecv.getContext('2d');
    bcv = document.createElement('canvas'); bcv.width = W / 4; bcv.height = H / 4; bctx = bcv.getContext('2d');
    document.getElementById('battle3d').hidden = true;
    const ff = () => { if (running) { timeScale = timeScale === 1 ? 3 : 1; SFX.battleRate?.(timeScale); } };
    cv.addEventListener('pointerdown', ff);
    window.addEventListener('keydown', e => { if (!running) return; if (e.key === 'Escape') skip(); if (e.key === ' ' || e.key === 'Enter') ff(); });
  }
  function skip() {
    if (!running || skipAll) return;
    skipAll = true;
    for (const tw of tweens.splice(0)) {
      Object.assign(tw.obj, tw.to);
      tw.r();
    }
    for (const waiter of waiters.splice(0)) waiter.r();
    SFX.clearBattle?.();
  }
  // ---------- timing ----------
  function wait(ms) { if (skipAll || ms <= 0) return Promise.resolve(); return new Promise(r => waiters.push({ t: now + ms, r })); }
  const EASE = { lin: t => t, out: t => 1 - Math.pow(1 - t, 3), in: t => t * t * t, io: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, back: t => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); } };
  function tween(obj, to, dur, ease = 'out') {
    if (skipAll) { Object.assign(obj, to); return Promise.resolve(); }
    return new Promise(r => { const from = {}; for (const k in to) from[k] = obj[k]; tweens.push({ obj, from, to, start: now, dur, ease: EASE[ease], r }); });
  }
  function setPose(a, name, dur = 160) { a.poseName = name; a.poseFrom = Object.assign({}, a.pose); a.poseTo = ART.POSES[name]; a.poseStart = now; a.poseDur = dur; }

  // ---------- particles ----------
  let particleSerial=0;
  function P(o) { if(typeof QUALITY!=='undefined'&&!QUALITY.keepParticle(particleSerial++))return;parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, life: 600, age: 0, size: 4, col: '#fff', type: 'glow', drag: 0.98, grav: 0, rot: 0, vr: 0, em: true }, o)); }
  function FX(o) { const f = Object.assign({ age: 0, life: 500 }, o); fxs.push(f); return f; }

  // ---------- actors ----------
  function makeActor(u, side) {
    const m = MECHS[u.mech]; const sc = SIZE_SCALE[m.size] * (['colossus', 'hollow'].includes(m.vis.body) ? 0.95 : m.vis.body === 'ship' ? 1.05 : m.vis.body === 'dragon' ? 1.25 : 1.6);
    const x = side === 'L' ? 330 : 950;
    const c = document.createElement('canvas'); c.width = 900; c.height = 900;
    const spr = (typeof ASSETS !== 'undefined') ? ASSETS.unit(typeof UNIT_FORMS !== 'undefined' ? UNIT_FORMS.resolve(u).battle : u.mech) || ASSETS.unit(u.mech) : null;
    let sprScale = 1; if (spr) { const tgt = { S: 207, M: 282, L: 320, XL: 365 }[m.size] || 200; sprScale = Math.min(tgt / (spr.h * spr.ground), (m.size === 'XL' ? 520 : 430) / spr.w); }
    return { spr, sprScale, fly: !!m.fly, poseName: 'idle', u, m, side, dir: side === 'L' ? 1 : -1, x, baseX: x, y: GROUND, ox: 0, oy: 0, scale: sc, pose: Object.assign({}, ART.POSES.idle), poseFrom: null, poseTo: null, flash: 0, flashFrames:0, squash:1, alpha: 1, visible: true, after: [], opts: {}, anchors: null, cv: c, cx: c.getContext('2d'), hp: u.hp, dispHP: u.hp, ghostHP: u.hp, hpAt: -Infinity, maxHP: CB.mstats(u).hp, en: u.en, will: u.will, tilt: 0 };
  }
  function anchor(a, key) {
    if (use3D && a.anchors3d) return (a.anchors3d[key === 'core' ? 'core' : key === 'head' ? 'head' : 'hand']).slice();
    const an = a.anchors || { coreX: 0, coreY: -70, handX: 30, handY: -60, headY: -110 };
    const lx = key === 'core' ? an.coreX : key === 'head' ? (an.headX??6) : an.handX;
    const ly = key === 'core' ? an.coreY : key === 'head' ? an.headY + 10 : an.handY;
    return [a.x + a.ox + a.dir * lx * a.scale, a.y + a.oy + ly * a.scale];
  }
  function center(a) { if (use3D && a.anchors3d) { const c = a.anchors3d.core, hd = a.anchors3d.head; return [c[0] * 0.7 + (a.x + a.ox) * 0.3, c[1] * 0.6 + (hd[1] + 40 * a.scale) * 0.4]; } const an = a.anchors; const cy = an ? (an.coreY + 8) : -70; return [a.x + a.ox + a.dir * (an ? an.coreX * 0.3 : 0) * a.scale, a.y + a.oy + cy * a.scale]; }
  const ATTACK_POSES = ['aim', 'raise', 'swing', 'punch', 'chest', 'dash'], HIT_POSES = ['hurt', 'guard'];
  function renderActor(a, t) {
    if (!a.visible) return;
    const c = a.cx; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 900, 900);
    if (a.spr) {
      // The field sheets use ready, wind-up, strike and recoil poses in reading order.
      const meta=a.spr.meta||{};
      const fi=HIT_POSES.includes(a.poseName) ? 3 : ATTACK_POSES.includes(a.poseName)
        ? (meta.poseAtlas && a.windup ? 1 : 2)
        : (meta.poseAtlas || reducedMotion() ? 0 : Math.floor(t*3+(a.side==='L'?0:.5))%2);
      const f = a.spr.frames[fi] || a.spr.frames[0], s = a.sprScale*(meta.scale||1), w = f.width * s, h = f.height * s;
      const still = reducedMotion();
      const hover = (meta.fly??a.fly) ? -28 + (still ? 0 : Math.sin(t * 2.2) * 6) : 0;
      const squash = still ? 1 : (a.squash||1)*(a.poseName==='dash' ? .95 : 1 + Math.sin(t*2.4)*.008);
      c.translate(450, 700 + hover); c.scale(1/squash, squash);
      const ink=a.depthInk ||= {};
      ink.frame=f; ink.width=w/squash; ink.height=h*squash;
      ink.centerY=hover+ink.height*(.5-a.spr.ground); ink.tilt=a.tilt; ink.flip=a.dir*(meta.facesLeft?-1:1);
      const paint=typeof ENEMIES!=='undefined'?ENEMIES.paint(a.u):null;
      if(paint){c.filter=paint.filter||'none';c.shadowColor=paint.color;c.shadowBlur=paint.glow;if(paint.aura&&Math.floor(t*30)%3===0)P({x:a.x+(Math.random()-.5)*w,y:a.y-Math.random()*h,vx:0,vy:-1,life:700,size:8,col:paint.color,type:'glow',drag:.99});}
      if(meta.facesLeft)c.scale(-1,1);c.drawImage(f, -w / 2, -h * a.spr.ground, w, h);if(meta.facesLeft)c.scale(-1,1);c.filter='none';c.shadowBlur=0;
      a.scale = 1; const gh = h * a.spr.ground;
      a.anchors = { coreX: 0, coreY: -gh * 0.52 + hover, handX: w * 0.38, handY: -gh * 0.6 + hover, headY: -gh * 0.9 + hover };
      if(meta.anchors){const point=(p)=>[(p[0]-.5)*w*(meta.facesLeft?-1:1),(p[1]-a.spr.ground)*h+hover],core=meta.anchors.core&&point(meta.anchors.core),muzzle=meta.anchors.muzzle&&point(meta.anchors.muzzle),head=meta.anchors.head&&point(meta.anchors.head);if(core){a.anchors.coreX=core[0];a.anchors.coreY=core[1];}if(muzzle){a.anchors.handX=muzzle[0];a.anchors.handY=muzzle[1];}if(head){a.anchors.headX=head[0];a.anchors.headY=head[1];}}
      { ctx.save(); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(a.x + a.ox, GROUND + 4, w * 0.32, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    } else {
      c.translate(450, 700); c.scale(a.scale, a.scale);
      a.anchors = ART.drawMech(c, a.m.vis, Object.assign({ t, pose: a.pose }, a.opts));
    }
    if (a.flashFrames>0 || a.rim) {
      c.setTransform(1,0,0,1,0,0);
      c.globalCompositeOperation='source-atop';
      if (a.rim) {
        const power=Math.max(0,1-(now-a.rim.start)/a.rim.duration);
        const rim=c.createLinearGradient(425,700,608,456);
        rim.addColorStop(0,ART.rgba(a.rim.color,0));
        rim.addColorStop(.62,ART.rgba(a.rim.color,0));
        rim.addColorStop(1,ART.rgba(a.rim.color,(.16+.14*power)*Math.sin(Math.PI*Math.min(1,power*.92))));
        c.fillStyle=rim; c.fillRect(0,0,900,900);
      }
      if (a.flashFrames>0 && !reducedMotion()) {
        c.fillStyle=ART.rgba(a.flashColor||'#ffffff',a.flashFrames===2?.84:.46);
        c.fillRect(0,0,900,900);
        a.flashFrames--;
      }
      c.globalCompositeOperation='source-over';
    }
    // afterimages
    a.after.forEach(g => { ctx.save(); ctx.globalAlpha = g.a * 0.32; ctx.translate(g.x, g.y); ctx.scale(a.dir, 1); ctx.drawImage(g.img, -450, -700); ctx.restore(); });
    ctx.save(); ctx.globalAlpha = a.alpha; ctx.translate(a.x + a.ox, a.y + a.oy); if (a.tilt) ctx.rotate(a.tilt); ctx.scale(a.dir, 1); ctx.drawImage(a.cv, -450, -700); ctx.restore();
  }
  function afterimage(a) { if (use3D && !a.spr) { R3D.ghost(a); return; } const img = document.createElement('canvas'); img.width = 900; img.height = 900; img.getContext('2d').drawImage(a.cv, 0, 0); a.after.push({ img, x: a.x + a.ox, y: a.y + a.oy, a: 1 }); if (a.after.length > 3) a.after.shift(); }

  // ---------- text pops ----------
  function popText(x, y, str, col, size = 42, life = 1100, opt = {}) { texts.push({ x, y, str, col, size, life, age: 0, vy: opt.vy != null ? opt.vy : -0.6, italic: opt.italic !== false }); }

  // Fixed framing height for an actor: its core, ignoring animated offsets.
  function coreHeight(a) { const an = a.anchors; return a.y + (an ? an.coreY + 8 : -70) * (a.scale || 1); }
  // Camera and body share a sampled clock with the scheduled contact events.
  function stageMotion(still) {
    let x = 0, y = 0;
    screenZoom = 1;
    if (activeShot && !skipAll) {
      const { a, d, start, sequence, gap, opts } = activeShot;
      sequence.evaluateAt(now-start,sampledShot);
      if (!still) {
        const [along, vertical, approach] = sampledShot.actor;
        a.ox = opts.ox + along*a.dir + approach*gap;
        a.oy = opts.oy + vertical;
        BATTLE_DIRECTOR.framing(sampledShot,a.x,d.x,W,H,shotFrame,coreHeight(a),coreHeight(d));
        screenZoom=shotFrame.zoom;
        x=shotFrame.x; y=shotFrame.y;
      }
    }
    for (const a of Object.values(actors)) {
      if (!a?.reactionMotion) continue;
      const { name, start, power, delay } = a.reactionMotion;
      const moving = !still && !skipAll && BATTLE_DIRECTOR.reactionAt(name,fxNow-start-delay,power,sampledReaction);
      a.ox = moving ? -a.dir*sampledReaction.x : 0;
      a.oy = moving ? sampledReaction.y : 0;
      a.tilt = moving ? -a.dir*sampledReaction.tilt : 0;
      a.squash = moving ? sampledReaction.squash : 1;
      if (!moving) a.reactionMotion = null;
    }
    // Keep the stage edges safe during wide tracking shots.
    const hMargin = W*(screenZoom-1)*.5, vMargin = H*(screenZoom-1)*.5;
    screenX = Math.max(-hMargin,Math.min(hMargin,x));
    screenY = Math.max(-vMargin,Math.min(vMargin,y));
  }

  function speedPlate(still) {
    if (still || !activeShot || sampledShot.plateMix <= .05) return;
    const { sequence, a, start } = activeShot;
    if (sequence.design.dash) {
      BATTLE_DIRECTOR.drawDashPlate(ctx,W,H,sampledShot.plateMix,a.dir,now-start);
      return;
    }
    const mode = sequence.design.plate;
    const strength = sampledShot.plateMix*.38;
    const drift = (now-start)*1.9;
    ctx.save();
    ctx.fillStyle = ART.rgba('#080f25',strength*.78);
    ctx.fillRect(0,0,W,H);
    for (let i=0;i<27;i++) {
      const depth = ((i*97)%101)/100;
      const y=95+(i*107)%520;
      const x=(i*149+drift*(depth+1)*(-a.dir)+W*20)%W;
      const near=mode==='radial' ? (x-W/2)*.33 : a.dir*(45+depth*190);
      const rake=mode==='arc' ? (-45+depth*72) : mode==='radial' ? (y-H/2)*.34 : -4;
      ctx.globalAlpha=strength*(.16+depth*.26);
      ctx.strokeStyle=depth>.65 ? '#c4eaff' : '#49638d';
      ctx.lineWidth=1+depth*3;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x+near,y+rake);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Trauma shake (threejs-gameplay-systems game-feel): offset grows with trauma²,
  // smooth value noise instead of a sine, at most about 11 px; gentle camera halves it.
  function shakeOffset(t, amount) { const trauma = Math.min(1, amount / 20); return 11 * trauma * trauma * (cameraMode === 'gentle' ? .5 : cameraMode === 'static' ? .35 : 1); }
  function shakeNoise(x, seed) { const i = Math.floor(x), f = x - i, h = n => { const v = Math.sin((n + seed) * 127.1) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; }; const u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; }
  // Whip-pans are smeared so the eye does not try to track a sharp moving image.
  function whipSmear(amount, dir) { if (amount <= .05) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); for (let i = 1; i <= 4; i++) { ctx.globalAlpha = .2 * amount; ctx.drawImage(cv, -dir * i * 18 * amount, 0); } ctx.restore(); }
  // ---------- render loop ----------
  function frame(ts) {
    if (!running) return;
    try {
      drawFrame(ts);
      if (!skipAll) raf = requestAnimationFrame(frame);
    } catch (error) {
      frameError = error;
      skip();
    }
  }
  function drawFrame(ts) {
    const realDt = Math.min(50, ts - (last || ts)); last = ts;
    if(realDt>0&&typeof QUALITY!=='undefined')QUALITY.observe(realDt,'battle');
    let dt = realDt * timeScale; if (skipAll) dt = 1000;
    const fxDt = dt;
    visualClock += realDt;
    if (hitstop > 0 && !skipAll) { hitstop -= realDt * timeScale; dt *= 0.05; }
    now += dt; fxNow += fxDt;
    // tweens
    for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; const k = Math.min(1, (now - tw.start) / tw.dur); const e = tw.ease(k); for (const key in tw.to) tw.obj[key] = tw.from[key] + (tw.to[key] - tw.from[key]) * e; if (k >= 1) { tweens.splice(i, 1); tw.r(); } }
    for (let i = waiters.length - 1; i >= 0; i--) if (now >= waiters[i].t) { waiters[i].r(); waiters.splice(i, 1); }
    for (const k in actors) { const a = actors[k]; if (!a) continue; if (a.poseTo) { const p = Math.min(1, (now - a.poseStart) / a.poseDur); a.pose = ART.lerpPose(a.poseFrom, a.poseTo, EASE.out(p)); if (p >= 1) a.poseTo = null; } a.flash = Math.max(0, a.flash - dt / 120); a.after.forEach(g => g.a -= dt / 150); a.after = a.after.filter(g => g.a > 0); a.dispHP += (a.hp - a.dispHP) * Math.min(1, dt / 94);
      if (now-a.hpAt > 220) a.ghostHP += (a.hp-a.ghostHP)*Math.min(1,dt/240);
    }
    bgOff += 20 * dt / 1000;
    shake = Math.max(0, shake - 36 * fxDt / 1000);
    // ---- draw
    const t = now / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (use3D) ctx.clearRect(0, 0, W, H);
    ctx.save();
    const still = reducedMotion();
    stageMotion(still);
    const quake = still || (activeShot && sampledShot.moving) ? 0 : shakeOffset(fxNow, shake);
    const sx = screenX + quake * shakeNoise(fxNow * .031, 1.7);
    const sy = screenY + quake * .22 * shakeNoise(fxNow * .027, 5.3);
    const zoom = screenZoom;
    const vfx=typeof BATTLE_VFX!=='undefined' ? BATTLE_VFX : null;
    vfx?.begin(!skipAll&&!use3D&&(typeof QUALITY==='undefined'||!QUALITY.low),sx,sy,zoom,
      {reduced:still,compact:innerWidth<760||matchMedia('(pointer: coarse)').matches});
    ctx.translate(W / 2 + sx, H / 2 + sy); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2);
    if (use3D) {
      if (!ASSETS.drawBattleBG(bgCtx, W, H, bgKey, bgOff)) ART.drawBG(bgCtx, W, H, bgKey, t, bgOff);
      R3D.battleFrame(actors, t, sx, sy, zoom, bgOff);
      ctx.clearRect(-W, -H, W * 3, H * 3);
    } else {
      if (!ASSETS.drawBattleBG(ctx, W, H, bgKey, bgOff)) ART.drawBG(ctx, W, H, bgKey, t, bgOff);
      speedPlate(still);
      for (const k in actors) { const a = actors[k]; if (!a.visible || a.spr) continue; ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(a.x + a.ox, GROUND + 6, 70 * a.scale / 1.6, 10, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    ectx.setTransform(1, 0, 0, 1, 0, 0); ectx.clearRect(0, 0, W, H); ectx.globalCompositeOperation = 'lighter';
    for (const k of ['L', 'R', 'S']) { const a = actors[k]; if (a && (!use3D || a.spr)) renderActor(a, t); }
    // particles
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.age += fxDt; if (p.age >= p.life) { parts.splice(i, 1); continue; }
      const f = fxDt / 16; p.vx *= Math.pow(p.drag, f); p.vy *= Math.pow(p.drag, f); p.vy += p.grav * f; p.x += p.vx * f; p.y += p.vy * f; p.rot += p.vr * f;
      const k = p.age / p.life, c = p.em ? ectx : ctx;
      if (p.type === 'paintShard') {
        if (p.y>GROUND) { p.y=GROUND; p.vy=-Math.abs(p.vy)*.34; }
        const [sx,sy,w,h] = p.crop;
        c.save(); c.globalAlpha=1-k; c.translate(p.x,p.y); c.rotate(p.rot); c.scale(p.dir,1);
        c.drawImage(p.image,sx,sy,w,h,-w/2,-h/2,w,h); c.restore();
      } else {
        ART.glowDot(c,p.x,p.y,p.size*(1-k*.5),p.col,1-k);
      }
    }
    for (let i = fxs.length - 1; i >= 0; i--) { const f = fxs[i]; f.age += f.impact ? fxDt : dt; const k = Math.min(1, f.age / f.life); f.draw(ctx, ectx, k); if (f.age >= f.life) { fxs.splice(i, 1); f.done && f.done(); } }
    // bloom composite
    ctx.globalCompositeOperation = 'lighter';
    if (!still && !(typeof QUALITY !== 'undefined' && QUALITY.low)) {
      bctx.clearRect(0,0,bcv.width,bcv.height); bctx.filter='blur(6px)';
      bctx.drawImage(ecv,0,0,bcv.width,bcv.height); bctx.filter='none';
      ctx.globalAlpha=.82; ctx.drawImage(bcv,0,0,W,H); ctx.globalAlpha=1;
    }
    ctx.drawImage(ecv,0,0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    const optical=vfx?.render(cv,actors);
    if (optical) {
      ctx.drawImage(optical,0,0,W,H);
    } else if (!still && typeof QUALITY!=='undefined' && !QUALITY.low && typeof BATTLE_PARTICLES!=='undefined') {
      const flecks = BATTLE_PARTICLES.frame(fxNow,sx,sy,zoom);
      if (flecks) { ctx.globalCompositeOperation = 'screen'; ctx.drawImage(flecks,0,0); ctx.globalCompositeOperation = 'source-over'; }
    }
    if (!still && activeShot && sampledShot.whip>0) whipSmear(sampledShot.whip, activeShot.a.dir);
    if (!still && activeShot && sampledShot.holdMix>0) {
      ctx.fillStyle = ART.rgba('#070a1a',sampledShot.holdMix);
      ctx.fillRect(0,0,W,H);
    }
    // vignette
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.95); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (weaponTitle) drawWeaponTitle(weaponTitle,still);
    // texts
    for (let i = texts.length - 1; i >= 0; i--) {
      const tx = texts[i]; tx.age += dt; if (tx.age > tx.life) { texts.splice(i, 1); continue; }
      const k = tx.age / tx.life, pop = !still && k < 0.12 ? 1.6 - k * 5 : 1;
      ctx.save(); ctx.translate(tx.x, tx.y + tx.vy * tx.age * 0.06); ctx.scale(pop, pop); ctx.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
      ctx.font = `${tx.italic ? 'italic ' : ''}800 ${tx.size}px "Arial Black", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.strokeText(tx.str, 0, 0);
      ctx.fillStyle = tx.col; ctx.fillText(tx.str, 0, 0);
      ctx.restore();
    }
    drawHUD(t);
    if (banner) drawBanner(t);
    if (cut) drawCut(t);
  }
  // ---------- HUD ----------
  function factionInk(a) {
    if (a.u.team!=='enemy') return '#85f3ff';
    if (a.m.armor==='BIO') return '#c3fc81';
    if (a.m.armor==='VOID') return '#dbbbff';
    if (a.m.faction==='free_states' || ['zephyr','tyrant','carmine_e'].includes(a.u.mech)) return '#ffab81';
    return '#f4db98';
  }
  function drawHUD(t) {
    for (const side of ['L', 'R']) {
      const a = actors.S && actors.S.side === side && actors.S.visible ? actors.S : actors[side];
      if (!a) continue;
      const x = side === 'L' ? 24 : W - 24 - 470, y = 22;
      ctx.save();
      ctx.fillStyle = 'rgba(17,23,39,0.94)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 470, y); ctx.lineTo(x + 450, y + 92); ctx.lineTo(x, y + 92); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ART.rgba(factionInk(a),.70); ctx.lineWidth = 1.5; ctx.stroke();
      const pid = a.u.portrait || a.u.pilot; const pimg = ART.portrait(pid, 'normal', 96, 120);
      ctx.save(); ctx.beginPath(); ctx.rect(x + 6, y + 6, 72, 80); ctx.clip(); ctx.drawImage(pimg, x - 6, y + 2, 96, 120); ctx.restore();
      ctx.fillStyle = '#fff0d1'; ctx.font = '700 23px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(a.u.nameOverride||a.m.name, x + 88, y + 27, 350);
      ctx.fillStyle = '#b9cbe0'; ctx.font = '500 15px system-ui, sans-serif'; ctx.fillText((a.u.pname || NAMES[a.u.pilot] || '') + '  ·  ' + ARMOR[a.m.armor].name, x + 88, y + 48, 350);
      // HP bar
      const bw = 300, frac = Math.max(0, a.dispHP / a.maxHP);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x + 88, y + 56, bw, 9);
      ctx.fillStyle = '#dbe8f4'; ctx.fillRect(x+88,y+56,bw*Math.max(0,Math.min(1,a.ghostHP/a.maxHP)),9);
      const hg = ctx.createLinearGradient(x + 88, 0, x + 88 + bw, 0); hg.addColorStop(0, frac < 0.3 ? '#ff3b5c' : '#2bd9a0'); hg.addColorStop(1, frac < 0.3 ? '#ff8a3d' : factionInk(a));
      ctx.fillStyle = hg; ctx.fillRect(x + 88, y + 56, bw * frac, 9);
      ctx.fillStyle = '#fff'; ctx.font = '650 15px system-ui, sans-serif'; ctx.fillText(`HP ${Math.max(0, Math.round(a.dispHP))} / ${a.maxHP}`, x + 88, y + 83, 158);
      ctx.fillStyle = '#ffd166'; ctx.fillText(`WILL ${a.u.will}`, x + 253, y + 83, 78);
      ctx.fillStyle = '#7dc8ff'; ctx.fillText(`EN ${a.u.en}`, x + 337, y + 83, 70);
      ctx.restore();
    }
  }
  function drawWeaponTitle(ticket,still) {
    const age = now-ticket.start;
    if (age>1400) { weaponTitle=null; return; }
    const x = ticket.side==='L' ? 78 : 790, y = 126, w = 412;
    ctx.save(); ctx.globalAlpha = Math.min(1,(1400-age)/260);
    ctx.translate(x+(still ? 0 : Math.max(0,1-age/160)*-22),y);
    ctx.fillStyle = '#111727f2'; ctx.strokeStyle = ticket.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(w,0); ctx.lineTo(w-23,60); ctx.lineTo(0,60); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = ticket.color; ctx.fillRect(0,0,6,60);
    ctx.font='700 12px monospace'; ctx.fillText(ticket.kind.toUpperCase(),21,18);
    ctx.fillStyle='#fff0d1'; ctx.font='800 28px system-ui'; ctx.fillText(ticket.name.toUpperCase(),20,45,w-55);
    ctx.restore();
  }
  function effect(stage, profile, from, to, duration=profile[stage], ground, impactFrame=false) {
    if (skipAll) return;
    const impact = stage === 'impact';
    if (impact && !reducedMotion() && typeof QUALITY!=='undefined' && !QUALITY.low && typeof BATTLE_PARTICLES!=='undefined'
      && (typeof BATTLE_VFX==='undefined'||!BATTLE_VFX.diagnostics().hardware)) {
      BATTLE_PARTICLES.burst(from[0],from[1],Math.sign(from[0]-to[0]) || 1,profile,profile.ink,fxNow);
    }
    let frames=0;
    FX({life:duration,impact,draw(c,e,k){
      const source = typeof from==='function' ? from() : from;
      const flash=impactFrame && frames++<2;
      if (typeof BATTLE_VFX!=='undefined'&&BATTLE_VFX.queue(stage,profile,k,source,to,ground,flash)) return;
      if (stage==='hold') return;
      SPECTACLE.paint(c,profile,stage,k,source[0],source[1],to[0],to[1],
        {still:reducedMotion(),low:typeof QUALITY!=='undefined'&&QUALITY.low,ground});
    }});
  }

  function sound(stage,profile,[x]) {
    if (skipAll) return;
    if (SFX.weapon) { SFX.weapon(stage,profile,(x/W)*2-1); return; }
    if (stage==='charge') SFX.play('charge');
    else {
      const cue = {bolt:'shot',repeat:'shot',shell:'cannon',salvo:'missile',beam:'beam',lance:'megabeam',
        edge:'slash',crosscut:'slash',knuckle:'rocket',auger:'drill',drone:'laser',plasma:'fireball',
        singularity:'bigboom',chorus:'choir',breath:'fireball',rail:'rail',fork:'zap',tether:'rail',
        scan:'sonar',shield:'barrier',bloom:'spores',null:'nullring',crest:'shriek'}[profile.family];
      SFX.play(cue||'shot');
    }
  }
  function drawBanner(t) {
    const b = banner; const k = reducedMotion() ? 1 : Math.min(1, (now - b.start) / 180);
    const left = b.side === 'L';
    const y = H - 150, x = left ? -620 + 640 * EASE.out(k) : W - 20 - 620 * EASE.out(k);
    ctx.save();
    ctx.fillStyle = 'rgba(4,8,16,0.86)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 620, y); ctx.lineTo(x + 590, y + 120); ctx.lineTo(x - 30, y + 120); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = ART.rgba(b.col, 0.8); ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + 116, y + 4); ctx.lineTo(x + 92, y + 116); ctx.lineTo(x - 20, y + 116); ctx.closePath(); ctx.clip();
    ctx.drawImage(ART.portrait(b.pid, b.expr, 112, 140), x - 6, y - 4, 112, 140); ctx.restore();
    ctx.fillStyle = b.col; ctx.font = '700 19px system-ui, sans-serif'; ctx.fillText(b.name, x + 126, y + 30, 450);
    ctx.fillStyle = '#fff'; ctx.font = '600 23px system-ui, sans-serif';
    wrap(ctx, b.text.slice(0, Math.floor((now - b.start) / 18)), x + 126, y + 58, 450, 26);
    ctx.restore();
  }
  function wrap(c, s, x, y, w, lh) { const words = s.split(' '); let line = ''; for (const wd of words) { const tst = line + wd + ' '; if (c.measureText(tst).width > w && line) { c.fillText(line, x, y); line = wd + ' '; y += lh; } else line = tst; } c.fillText(line, x, y); }
  function drawCut(t) {
    const k = Math.min(1, (now - cut.start) / 260); const out = cut.end && now > cut.end - 200 ? (cut.end - now) / 200 : 1;
    ctx.save(); ctx.globalAlpha = Math.max(0, out);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, W, H);
    // radial speed lines
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.strokeStyle = ART.rgba(cut.col, 0.35);
    for (let i = 0; i < 60; i++) { const a = i * 0.105 + now * 0.0004; ctx.lineWidth = 2 + (i % 4) * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 200, Math.sin(a) * 200); ctx.lineTo(Math.cos(a) * 1000, Math.sin(a) * 1000); ctx.stroke(); }
    ctx.restore();
    // eye band
    const by = 210, bh = 170, bx = (1 - EASE.out(k)) * (cut.side === 'R' ? W : -W);
    ctx.save(); ctx.translate(bx, 0);
    ctx.fillStyle = ART.rgba(cut.col, 0.9); ctx.fillRect(0, by - 6, W, bh + 12);
    ctx.beginPath(); ctx.rect(0, by, W, bh); ctx.clip();
    const p = ART.portrait(cut.pid, 'angry', 240, 300);
    ctx.drawImage(p, 0, 70, 240, 120, W / 2 - 560, by - 40, 1120, 560 * 0.5 + 40);
    if(cut.pid2){ctx.save();ctx.beginPath();ctx.rect(W/2,by,W/2,bh);ctx.clip();const p2=ART.portrait(cut.pid2,'angry',240,300);ctx.drawImage(p2,0,70,240,120,W/2-80,by-40,720,320);ctx.restore();ctx.strokeStyle='#ffffff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(W/2+35,by);ctx.lineTo(W/2-35,by+bh);ctx.stroke();}
    ctx.restore();
    // text
    ctx.font = 'italic 800 34px "Chakra Petch", sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = '#000'; ctx.strokeText(cut.text, W / 2, by + bh + 70); ctx.fillStyle = '#fff'; ctx.shadowColor = cut.col; ctx.shadowBlur = 20; ctx.fillText(cut.text, W / 2, by + bh + 70);
    ctx.font = '900 72px "Saira Condensed", "Chakra Petch", sans-serif'; ctx.fillStyle=cut.col;
    ctx.save(); ctx.translate(W/2,by-38);
    const slam=reducedMotion()?1:1+.66*(1-EASE.out(k));
    ctx.scale(slam,slam);
    ctx.strokeText(cut.wname.toUpperCase(),0,0,W*.85);
    ctx.fillText(cut.wname.toUpperCase(),0,0,W*.85);
    ctx.restore();
    ctx.restore();
  }

  // ---------- reactions ----------
  function react(d,a,res,profile,st,final,where) {
    if (skipAll) return;
    const cx = (where[0]-W*.5)*screenZoom+W*.5+screenX;
    const cy = (where[1]-H*.5)*screenZoom+H*.5+screenY;
    if (!res.hit) {
      if (st.dodged) return;
      st.dodged = true;
      SFX.impact?.({miss:true, x:(cx/W)*2-1});
      if (!SFX.impact) SFX.play('whoosh');
      if (!reducedMotion()) {
        afterimage(d);
        tween(d, {ox:-d.dir*55,oy:d.fly?-28:-8},120,'out')
          .then(() => wait(160)).then(() => tween(d,{ox:0,oy:0},170,'io'));
      }
      popText(cx,cy-50,res.phantom?'PHANTOM':'MISS','#b8e7df',38);
      return;
    }
    const guard = !!res.barrier || st.mode==='defend';
    const isLarge = profile.heavy || res.crit;
    const source = center(a);
    if (guard && (!st.barrierShown || final)) {
      const facets = SPECTACLE.profile('shieldburst',{pow:2700});
      effect('impact',facets,where,source,520);
      if (res.barrier && !st.barrierShown) {
        popText(cx,cy-106,res.barrier.name.toUpperCase(),'#c1d8ec',24);
        st.barrierShown = true;
      }
    }
    if (SFX.impact) SFX.impact({family:profile.family,type:profile.type,power:profile.power,
      critical:res.crit,guard:st.mode==='defend',barrier:!!res.barrier,final,x:(cx/W)*2-1});
    else SFX.play('hit');

    if (!st.knock || final || profile.family==='repeat') {
      st.knock = true;
      const reaction = now;
      d.reaction = reaction;
      setPose(d,guard?'guard':'hurt',50);
      if (!reducedMotion()) {
        const name = guard ? 'guard' : CHOREO[profile.family]?.reaction || 'flinch';
        d.reactionMotion = { name, start:fxNow, delay:final?55:0, power:isLarge ? 1.16 : final ? 1 : .5 };
      }
      wait(295).then(() => { if (d.reaction===reaction && ['guard','hurt'].includes(d.poseName)) setPose(d,'idle',100); });
    }
    if (!final) {
      if (!reducedMotion()) hitstop = Math.max(hitstop,22);
      if (!guard) effect('impact',{...profile,power:profile.power*.54,count:5},where,source,230);
      return;
    }

    const still = reducedMotion();
    const share = Math.max(0,Math.min(1,res.dmg/d.maxHP));
    hitstop = still ? 0 : Math.min(180,60 + share*95 + (res.crit ? 28 : 0));
    shake = Math.max(shake,guard?4:8+share*11);
    const canFlash = !still && visualClock-lastShock >= 340;
    if (canFlash) {
      d.flash = guard?.12:.76;
      d.flashFrames=2;
      d.flashColor=profile.type==='KIN'?'#ffffff':profile.core;
      lastShock = visualClock;
    }
    if (!guard) {
      const floor=d.fly||['space','vael'].includes(bgKey) ? undefined : d.y+4;
      effect('impact',{...profile,debris:d.m.armor==='BIO'?'bio':'armor'},where,source,profile.impact,floor,
        canFlash && (isLarge || BATTLE_DIRECTOR.specialty(profile)));
    }
    d.hp = st.hpAfter;
    d.hpAt = now;
    popText(cx,cy-42,String(res.dmg),res.crit?'#ffbd7c':'#fff1d5',res.crit?62:49,1310);
    if (res.crit) popText(cx,cy-104,'CRITICAL','#ffbd7c',25,1110);
    const ef = effLabel(res.mult);
    if (res.mult !== 1) popText(cx,cy+46,ef.t,ef.c,23,1200,{vy:.2});
    if (res.status) popText(cx,cy+80,STATUS[res.status].name.toUpperCase(),STATUS[res.status].color,22,1260,{vy:.2});
    if (st.mode==='defend') popText(cx,cy-150,'GUARD','#b8dbed',23);
  }

  async function destroy(d) {
    const [x,y] = center(d);
    if (skipAll) { d.visible=false; return; }
    const still = reducedMotion(), wreck = SPECTACLE.profile('cannon',{pow:5000,big:true,name:d.m.name});
    SFX.play('alarm');
    setPose(d,'hurt',90);
    if (!still) await tween(d,{oy:10,alpha:.76},238,'in');
    await wait(still ? 110 : 72);
    SFX.play('bigboom');
    shake = 20;
    hitstop = still?0:104;
    effect('impact',wreck,[x,y],[x-d.dir*100,y],1100,d.fly?undefined:GROUND+4);
    if (d.spr && !still) {
      const image = document.createElement('canvas');
      image.width = d.cv.width; image.height = d.cv.height;
      image.getContext('2d').drawImage(d.cv,0,0);
      const span = d.spr.frames[0].width*d.sprScale*(d.spr.meta?.scale||1);
      const tall = Math.min(400,d.spr.frames[0].height*d.sprScale*(d.spr.meta?.scale||1));
      for (let row=0;row<3;row++) for (let col=0;col<3;col++) {
        const w=span/3,h=tall/3,sx=450-span*.5+col*w,sy=700-tall+row*h;
        P({type:'paintShard',image,crop:[sx,sy,w,h],dir:d.dir,
          x:d.x+d.ox+d.dir*(sx+w*.5-450),y:d.y+d.oy+sy+h*.5-700,
          vx:(col-1)*4.2*d.dir,vy:-2-row*3,grav:.24,drag:.98,vr:(col-1)*.041,life:780,em:false});
      }
    }
    d.visible=false;
    await wait(590);
  }

  function typeCol(w) { return ATK[w.type].color; }
  function attackSocket(kind,a,w) {
    if (['wave','breath','lightning'].includes(kind) || kind==='vulcan'&&w.name.startsWith('Head')) return 'head';
    if (['missile','funnel','spirit','gravity','sonar','shieldburst','spores','nullring'].includes(kind)
      || kind==='megabeam'&&(w.chestBeam||a.m.vis.body!=='humanoid')) return 'core';
    return 'hand';
  }
  async function playSequence(kind,a,d,w,res,st,final,leadIn=false) {
    if (skipAll) return;
    const profile = SPECTACLE.profile(kind,w), still = reducedMotion();
    profile.finisher = profile.finisher && final;
    // Finisher lead-in strikes are brisk two-shots; the close-up, whip and long
    // aftermath are saved for the final blow so the whole move stays near 5–7 s.
    if (leadIn) { profile.heavy = false; profile.combo = false; profile.charge = Math.round(Math.max(380, Math.min(620, profile.charge * .5))); }
    const sequence = BATTLE_DIRECTOR.compile(profile,{ final,finisher:!!w.finisher&&final,camera:cameraMode });
    const socket = attackSocket(kind,a,w);
    const pose = kind==='megabeam' && socket==='hand' ? 'aim' : profile.pose;
    const aim = center(d);
    const destination = res.hit ? aim : [aim[0]+a.dir*95,aim[1]-77];
    const dash = sequence.design.dash;
    if (a.reactionMotion) {
      a.ox = 0; a.oy = 0; a.tilt = 0; a.squash=1;
      a.reactionMotion = null;
    }
    const opts = {ox:a.ox,oy:a.oy};
    activeShot = {a,d,start:now,sequence,gap:d.x-a.x,opts};
    a.windup = true;
    a.rim={color:profile.ink,start:now,duration:profile.charge+profile.hold+profile.travel};
    setPose(a,pose,Math.min(110,profile.charge*.32));
    if (dash && profile.family!=='knuckle' && a.m.vis.body==='humanoid' && !['sword','axe','lance','drill'].includes(a.m.vis.weapon)) {
      a.opts.weapon = profile.family==='auger' ? 'drill' : 'saber';
    }
    if (profile.family==='repeat'||profile.family==='auger') a.opts.spin = 3;
    if (profile.family==='plasma'||profile.family==='lance') a.opts.coreGlow = .7;
    const emission = () => anchor(a,socket);
    const ground = d.fly||['space','vael'].includes(bgKey) ? undefined : d.y+4;
    sound('charge',profile,emission());
    effect('charge',profile,emission,destination);
    const start = now;
    try {
      await wait(profile.charge);
      effect('hold',profile,emission,destination,Math.max(1,start+sequence.release-now));
      for (let i=0; i<sequence.strikes.length; i++) {
        const strike = sequence.strikes[i];
        await wait(Math.max(0,start+strike.at-now));
        if (skipAll) return;
        a.windup = false;
        if (dash && !still && i===0) {
          afterimage(a);
          a.opts.thrust=1;
          setPose(a,['auger','knuckle'].includes(profile.family)?'punch':'swing',64);
        }
        const muzzle = anchor(a,socket);
        const finish = sequence.strikes.length===1 ? destination : [destination[0],destination[1]+(i-(sequence.strikes.length-1)/2)*12];
        sound('release',profile,muzzle);
        effect('travel',profile,muzzle,finish,strike.travel+12,ground);
        await wait(Math.max(0,start+strike.contact-now));
        react(d,a,res,profile,st,strike.commit,res.hit?finish:aim);
      }
      await wait(Math.max(0,start+sequence.duration-now));
    } finally {
      activeShot = null;
      a.ox = opts.ox; a.oy = opts.oy;
      a.windup = false; a.rim=null;
      a.opts.thrust=0; a.opts.spin=1; a.opts.coreGlow=0; a.opts.weapon=null;
      setPose(a,'idle',180);
    }
  }

  async function cutIn(a, w, partner) {
    const pid = a.u.portrait || a.u.pilot, time=w.finisher?880:305;
    cut = { start: now, pid, pid2:partner?.u.pilot, text: w.cut || '', wname: w.name, col: typeCol(w), side: a.side, end: now + time };
    SFX.play('cutin'); await wait(time); cut = null;
  }
  function say(a, kind) {
    const lines = (PILOTS[a.u.pilot] && PILOTS[a.u.pilot].lines) || (EPILOTS[a.u.lineSet] && EPILOTS[a.u.lineSet].lines) || EPILOTS.grunt_c.lines;
    const pool = lines[kind] || lines.atk; const line = pool[Math.floor(Math.random()*pool.length)];
    const text = typeof DIALOGUE === 'undefined' ? line : DIALOGUE.plain(line);
    banner = { start: now, side: a.side, pid: a.u.portrait || a.u.pilot, name: a.u.pname || NAMES[a.u.pilot] || '', text, col: factionInk(a), expr: kind === 'hit' ? (a.m.armor === 'BIO' ? 'hurt' : 'shock') : kind === 'kill' ? 'smile' : 'angry' };
  }

  async function doAttack(a, d, ev) {
    const st = { mode: ev.mode, hpAfter: ev.hpAfter };
    say(a, 'atk');
    // weapon name flash
    weaponTitle = {side:a.side,start:now,name:ev.w.name,color:typeCol(ev.w),kind:ATK[ev.w.type].name};
    await wait(ev.w.finisher ? 245 : 140);
    if (ev.w.finisher) {
      banner = null; await cutIn(a, ev.w, ev.comboPartner?actors.S:null);
      const seq = ev.w.seq || ['slash'];
      for (let i = 0; i < seq.length; i++) await playSequence(seq[i], ev.comboPartner&&actors.S&&i%2&&i<seq.length-1?actors.S:a, d, ev.w, ev.res, st, i === seq.length - 1, i < seq.length - 1);
    } else {
      if (ev.w.big) {
        banner=null;
        await cutIn(a,ev.w);
      }
      await playSequence(ev.w.anim, a, d, ev.w, ev.res, st, true);
    }
    if (skipAll) return;
    if (!ev.res.hit) { st.final = true; }
    d.hp = ev.hpAfter;
    banner = null;
    if (ev.hpAfter <= 0) { await wait(200); say(d, 'hit'); await wait(400); banner = null; await destroy(d); say(a, 'kill'); await wait(620); banner = null; }
    else { say(d, ev.res.hit ? 'hit' : 'dodge'); await wait(ev.res.hit ? 360 : 490); banner = null; }
  }

  // Public: play an exchange. opts: {left, right, events:[{by:'L'|'R', w, res, mode, hpAfter, support:unit}], bg}
  async function play(opts) {
    if (!cv) init();
    // Painted actors and painted environments share one canvas. Only use the
    // 3D fallback when an exchange has no painted unit assets at all.
    use3D = false;
    if (R3D.ok && !(typeof QUALITY!=='undefined'&&QUALITY.low) && !ASSETS.unit(opts.left.mech) && !ASSETS.unit(opts.right.mech)) {
      try { if (!bgCv) { bgCv=document.createElement('canvas');bgCv.width=W;bgCv.height=H;bgCtx=bgCv.getContext('2d'); } R3D.battleInit(document.getElementById('battle3d'),bgCv);use3D=true; } catch(e) { console.warn('3D battle disabled',e); }
    }
    document.getElementById('battle3d').hidden = !use3D;
    const el = document.getElementById('battle'); el.hidden = false;
    let restoreScore;
    try {
      restoreScore=typeof SFX.battle==='function'?SFX.battle(opts.left,opts.right,typeof G!=='undefined'?G.map?.ch:null):null;
      frameError = null;
      running = true; skipAll = false; timeScale = SAVE.settings.anim === 'fast' ? 2 : SAVE.settings.anim === 'cinematic' ? .8 : 1; cameraMode = ['full','gentle','static'].includes(SAVE.settings.camera) ? SAVE.settings.camera : 'full'; now = 0; fxNow = 0; last = 0;
      SFX.battleRate?.(timeScale);
      weaponTitle = null; hitstop = 0; shake = 0;
      if (typeof BATTLE_PARTICLES!=='undefined') BATTLE_PARTICLES.reset();
      parts.length = 0; fxs.length = 0; tweens.length = 0; waiters.length = 0; texts.length = 0; cut = null; banner = null; activeShot = null; lastShock = -Infinity; visualClock = 0;
      bgKey = opts.bg || 'sky'; bgOff = 0; if (use3D) R3D.battleBegin(bgKey, !!ASSETS.drawBattleBG(bgCtx, W, H, bgKey, 0));
      actors = { L: makeActor(opts.left, 'L'), R: makeActor(opts.right, 'R') };
      actors.L.hp = actors.L.ghostHP = actors.L.dispHP = opts.left.hpStart; actors.R.hp = actors.R.ghostHP = actors.R.dispHP = opts.right.hpStart;
      // intro slide
      actors.L.ox = reducedMotion() ? 0 : -500; actors.R.ox = reducedMotion() ? 0 : 500;
      raf = requestAnimationFrame(frame);
      SFX.play('whoosh');
      await Promise.all([tween(actors.L, { ox: 0 }, 220, 'out'), tween(actors.R, { ox: 0 }, 220, 'out')]);
      await wait(110);
      if(opts.intercept){const {side,target}=opts.intercept,guard=actors[side],protectedActor=makeActor(target,side);protectedActor.hp=protectedActor.ghostHP=protectedActor.dispHP=target.hp;actors[side]=protectedActor;actors.S=guard;guard.ox=-guard.dir*550;SFX.play('barrier');popText(guard.x,200,'SUPPORT DEFEND','#92d7ff',30,1300,{vy:0});await Promise.all([tween(protectedActor,{ox:-protectedActor.dir*100,alpha:.25},260),tween(guard,{ox:0},300)]);actors[side]=guard;actors.S=null;}
      for (const ev of opts.events) {
        let a = actors[ev.by]; const d = actors[ev.by === 'L' ? 'R' : 'L'];
        if (skipAll || !a.visible || !d.visible) break;
        if(ev.comboPartner){const partner=makeActor(ev.comboPartner,ev.by);partner.x=a.x-a.dir*120;partner.ox=-a.dir*500;actors.S=partner;await tween(partner,{ox:0},300);popText(a.x,200,'COMBINATION ATTACK','#ffd166',30,1400,{vy:0});await doAttack(a,d,ev);await tween(partner,{ox:-a.dir*500},250);actors.S=null;
        } else if (ev.support) { // support attacker slides in
          const s = makeActor(ev.support, ev.by); s.ox = a.dir * -600; s.hp = s.ghostHP = s.dispHP = ev.support.hp; actors.S = s;
          tween(a, { ox: a.dir * -500, alpha: 0 }, 300, 'in'); await tween(s, { ox: 0 }, 350, 'out');
          popText(s.x, 200, 'SUPPORT ATTACK', '#7dffb0', 28, 1200, { vy: 0 });
          await doAttack(s, d, ev);
          await tween(s, { ox: a.dir * -600 }, 300, 'in'); actors.S = null; await tween(a, { ox: 0, alpha: 1 }, 300, 'out');
        } else {
          await doAttack(a, d, ev);
        }
        await wait(150);
      }
      await wait(400);
      if (frameError) throw frameError;
    } finally {
      running = false;
      cancelAnimationFrame(raf);
      el.hidden = true;
      restoreScore?.();
    }
  }
  return { play, init,skip,fastForward:()=>{if(running){timeScale=timeScale===1?3:1;SFX.battleRate?.(timeScale)}} };
})();
