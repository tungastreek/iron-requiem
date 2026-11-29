// Map avatars are upright sprites on the tactical canvas, using the terrain camera’s projection.
'use strict';
const MAP_UNITS = (() => {
  const sprites = new Map();
  const teamColors = Object.freeze({ player:'#72e6ff', ally:'#a6fbc0', enemy:'#ff94ae' });
  const ringBacking = '#080f1b';
  const warned = new Set();
  // Form changes animate on the board: a squash, a white silhouette flash and motes,
  // with the sheet swapped at the flash peak. Upgrades add a light pillar.
  const FX = { transform: 620, awaken: 1250 };
  function morph(u, kind = 'transform') { u.formFx = { kind, start: performance.now(), from: u.formFrom || null }; }
  function spriteFor(u) {
    const r = typeof UNIT_FORMS !== 'undefined' ? UNIT_FORMS.resolve(u) : { avatar: u.mech };
    const exact = sprites.get(r.avatar);
    if (exact) return { sprite: exact, badge: null };
    const fallback = r.fallbackAvatar && sprites.get(r.fallbackAvatar);
    if (fallback && !warned.has(r.avatar)) { warned.add(r.avatar); console.warn('Missing map avatar for form', r.avatar, '- drawing', r.fallbackAvatar); }
    return fallback ? { sprite: fallback, badge: r.badge || '+' } : null;
  }

  async function load() {
    const assets = window.IRON_ART_META;
    const ids = Object.keys(assets?.mapUnits || {});
    // Keep image decoding bounded alongside the main atlas loader.
    const worker = async () => {
      while (ids.length) {
        const id = ids.shift();
        const meta = assets.mapUnits[id];
        if (!assetValid(meta)) continue;
        const image = await ASSETS.loadImage('assets/map-units/' + id);
        if (image?.width === meta.cell * 8 && image.height === meta.cell) sprites.set(id, { image, meta });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }

  function assetValid(meta) {
    if (![256, 512].includes(meta?.cell) || (meta?.tiles ?? 1) !== meta.cell / 256 ||
      !Array.isArray(meta.foot) || meta.foot.length !== 2 || !meta.foot.every(n => n > 0 && n < 1)) return false;
    return Object.entries({ idle:4, move:2, attack:1, hurt:1 }).every(([kind,count]) => {
      const ids = meta.frames?.[kind];
      return ids?.length === count && ids.every(i => Number.isInteger(i) && i >= 0 && i < 8);
    });
  }

  function frameIndex(meta, state, t, still) {
    const frames = meta.frames[state];
    if (still || frames.length === 1) return frames[0];
    return frames[Math.floor(Math.max(0,t) * (meta.fps?.[state] || 4)) % frames.length];
  }

  function base(ctx, u, x, y, size, done, selected, raised) {
    ctx.save();
    const ry = size * (raised ? .13 : .16);
    ctx.beginPath();
    ctx.ellipse(x, y, size * .38, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = ringBacking;
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, size * .055);
    ctx.strokeStyle = ringBacking;
    ctx.stroke();
    ctx.strokeStyle = teamColors[u.team] || teamColors.enemy;
    ctx.lineWidth = Math.max(1, size * .033);
    ctx.globalAlpha = done ? .62 : 1;
    if (u.team === 'ally') ctx.setLineDash([1.5, 2]);
    if (u.team === 'enemy') ctx.setLineDash([size * .19, size * .065]);
    ctx.stroke();
    ctx.setLineDash([]);
    if (selected) {
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(x, y, size * .44, ry * 1.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw(ctx, u, x, y, size, t, opt) {
    const fx = u.formFx, age = fx ? performance.now() - fx.start : 0, span0 = fx ? FX[fx.kind] || FX.transform : 0;
    if (fx && age > span0) u.formFx = null;
    const active = u.formFx && !opt.still;
    const k = active ? age / span0 : 1;
    // Before the flash peak the old form is still on the board.
    const shown = active && k < .5 && fx.from ? { ...u, mech: fx.from.mech, mode: fx.from.mode } : u;
    const found = spriteFor(shown);
    if (!found) return false;
    const { image, meta } = found.sprite;
    if (active && fx.kind === 'awaken') pillar(ctx, x, y, size, k);
    const moving = !!u.anim;
    const state = opt.flash ? 'hurt' : moving ? 'move' : opt.attacking ? 'attack' : 'idle';
    const frame = frameIndex(meta, state, moving ? opt.elapsed / 1000 : t + u.uid * .18, opt.still);
    const span = size * (meta.tiles === 2 ? 2 : 1.24);
    const lift = (opt.hovered ? size * .10 : 0) + (meta.flyer ? size * (meta.hover ?? .18) : 0);
    const bob = meta.flyer && !opt.still ? Math.sin(t * 4 + u.uid) * size * .04 : 0;
    ctx.save();
    ctx.translate(x, y - lift + bob);
    if ((u.team === 'enemy') !== !!meta.facesLeft) ctx.scale(-1, 1);
    if (opt.done) ctx.filter = 'saturate(35%) brightness(.79)';
    if (active) { const sq = 1 + .22 * Math.sin(Math.PI * Math.min(1, k * 2)); ctx.scale(1 / sq, sq); }
    ctx.drawImage(image, frame * meta.cell, 0, meta.cell, meta.cell, -meta.foot[0] * span, -meta.foot[1] * span, span, span);
    if (active) flash(ctx, image, meta, frame, span, k);
    ctx.restore();
    if (active) motes(ctx, x, y - lift - size * .45, size, k, u.team);
    if (found.badge) formBadge(ctx, x + size * .3, y - lift - size * .95, size, found.badge);
    if (opt.hp < .30 && !opt.still) {
      ctx.save();
      for(let i=0;i<3;i++) {
        const k = (t * .8 + i * .33 + u.uid * .07) % 1;
        ctx.fillStyle = '#a5aab0';
        ctx.globalAlpha = (1-k) * .4;
        ctx.beginPath();
        ctx.arc(x - size * (.19 + k * .18), y - lift - size * (.54 + k * .36), size * (.026 + k * .05), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    return true;
  }

  // White silhouette of the current frame, peaking at the swap.
  let flashCv;
  function flash(ctx, image, meta, frame, span, k) {
    const a = Math.max(0, 1 - Math.abs(k - .5) * 3.2);
    if (a <= 0) return;
    flashCv ||= document.createElement('canvas');
    flashCv.width = flashCv.height = meta.cell;
    const f = flashCv.getContext('2d');
    f.clearRect(0, 0, meta.cell, meta.cell);
    f.drawImage(image, frame * meta.cell, 0, meta.cell, meta.cell, 0, 0, meta.cell, meta.cell);
    f.globalCompositeOperation = 'source-in'; f.fillStyle = '#ffffff'; f.fillRect(0, 0, meta.cell, meta.cell);
    f.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = a; ctx.drawImage(flashCv, -meta.foot[0] * span, -meta.foot[1] * span, span, span); ctx.globalAlpha = 1;
  }
  function motes(ctx, x, y, size, k, team) {
    ctx.save(); ctx.fillStyle = teamColors[team] || teamColors.player;
    for (let i = 0; i < 9; i++) {
      const ang = i / 9 * Math.PI * 2 + k * 2, r = size * (.2 + k * .55);
      ctx.globalAlpha = Math.max(0, 1 - k) * .9;
      ctx.beginPath(); ctx.arc(x + Math.cos(ang) * r, y + Math.sin(ang) * r * .6, size * .035, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
  function pillar(ctx, x, y, size, k) {
    const a = Math.sin(Math.PI * Math.min(1, k)) * .85, w = size * (.35 + .25 * Math.sin(Math.PI * k));
    ctx.save();
    const g = ctx.createLinearGradient(0, y - size * 3, 0, y);
    g.addColorStop(0, 'rgba(157,252,255,0)'); g.addColorStop(.7, `rgba(190,255,255,${a})`); g.addColorStop(1, `rgba(255,236,170,${a})`);
    ctx.fillStyle = g; ctx.fillRect(x - w / 2, y - size * 3, w, size * 3);
    ctx.restore();
  }
  function formBadge(ctx, x, y, size, text) {
    const r = Math.max(6, size * .13);
    ctx.save(); ctx.fillStyle = ringBacking; ctx.strokeStyle = '#9dfcff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9dfcff'; ctx.font = `800 ${Math.round(r * 1.3)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + .5); ctx.restore();
  }
  function has(key) { return sprites.has(key); }

  return { load, assetValid, frameIndex, base, draw, morph, spriteFor, has, teamColors, ringBacking };
})();
