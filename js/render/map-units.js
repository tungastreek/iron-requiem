// Map avatars are upright sprites on the tactical canvas, using the terrain camera’s projection.
'use strict';
const MAP_UNITS = (() => {
  const sprites = new Map();
  const teamColors = Object.freeze({ player:'#72e6ff', ally:'#a6fbc0', enemy:'#ff94ae' });
  const ringBacking = '#080f1b';
  const fallbackAliases = { carmine_e:'carmine', alteonz:'alteon', alteonz_s:'alteon_s' };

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
    const sprite = sprites.get(u.mech) || sprites.get(fallbackAliases[u.mech]);
    if (!sprite) return false;
    const { image, meta } = sprite;
    const moving = !!u.anim;
    const state = opt.flash ? 'hurt' : moving ? 'move' : opt.attacking ? 'attack' : 'idle';
    const frame = frameIndex(meta, state, moving ? opt.elapsed / 1000 : t + u.uid * .18, opt.still);
    const span = size * (meta.tiles === 2 ? 1.68 : 1.24);
    const lift = (opt.hovered ? size * .10 : 0) + (meta.flyer ? size * (meta.hover ?? .18) : 0);
    const bob = meta.flyer && !opt.still ? Math.sin(t * 4 + u.uid) * size * .04 : 0;
    ctx.save();
    ctx.translate(x, y - lift + bob);
    if ((u.team === 'enemy') !== !!meta.facesLeft) ctx.scale(-1, 1);
    if (opt.done) ctx.filter = 'saturate(35%) brightness(.79)';
    ctx.drawImage(image, frame * meta.cell, 0, meta.cell, meta.cell, -meta.foot[0] * span, -meta.foot[1] * span, span, span);
    ctx.restore();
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

  return { load, assetValid, frameIndex, base, draw, teamColors, ringBacking };
})();
