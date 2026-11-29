// Headless V4 checks. View the 48 px roster in-game for human recognition and baked-marker review.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { decodePNG } = require('../tools/verify.cjs');

const root = path.resolve(__dirname, '..');
const folder = path.join(root, 'assets/map-units');
const roster = ['c1', 'i1', 'c2', 'i2', 'c3'];
const frameGroups = { idle: [0, 1, 2, 3], move: [4, 5], attack: [6], hurt: [7] };
const largeAvatars = new Set(['behemoth', 'executor', 'halcyon']);
const threshold = 128;
const sampleSize = 48;
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function initialRoster() {
  const context = vm.createContext({});
  for (const module of ['types', 'mechs', 'pilots', 'story', 'expansion', 'enemy-deployments']) {
    vm.runInContext(read(`js/data/${module}.js`), context);
  }
  const ids = new Set(vm.runInContext(`(${JSON.stringify(roster)}).flatMap(id => {
    const chapter = CHAPTERS[id];
    const events = (chapter.events || []).flatMap(event => ['add', 'ally', 'join'].flatMap(key => event[key] || []));
    const allies = typeof chapter.allies === 'function'
      ? ['checkpoint', 'pumps'].flatMap(shelter_route => chapter.allies({ flags: { shelter_route } }))
      : chapter.allies || [];
    const recruits = [...chapter.pre, ...chapter.post, ...(chapter.events || []).flatMap(event => event.script || [])]
      .flatMap(beat => typeof beat.join === 'string' ? [{p:beat.join}] : []);
    return [...chapter.deploy, ...chapter.enemies, ...events, ...allies, ...recruits].map(unit => unit.m || PILOTS[unit.p]?.mech);
  })`, context));
  for (const id of ['alteon_s', 'carmine']) ids.add(id);
  return [...new Set([...ids].filter(Boolean).map(id => id === 'carmine_e' ? 'carmine' : id))].sort();
}

function measureFrame(image, cell, frame) {
  let minX = cell, minY = cell, maxX = -1, maxY = -1;
  const alphaAt = (x, y) => image.data[(y * image.width + frame * cell + x) * 4 + 3];
  for (let y = 0; y < cell; y++) {
    for (let x = 0; x < cell; x++) {
      if (alphaAt(x, y) < threshold) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  const mask = new Uint8Array(sampleSize ** 2);
  for (let y = 0; y < sampleSize; y++) for (let x = 0; x < sampleSize; x++) {
    mask[y * sampleSize + x] = Number(alphaAt(Math.floor((x + .5) * cell / sampleSize),
      Math.floor((y + .5) * cell / sampleSize)) >= threshold);
  }
  return { minX, minY, maxX, maxY, centerX: (minX + maxX) / 2, mask };
}

function overlap(a, b) {
  let intersection = 0, union = 0;
  for (let i = 0; i < a.length; i++) {
    intersection += a[i] & b[i];
    union += a[i] | b[i];
  }
  return union ? intersection / union : 0;
}

function contrast(a, b) {
  const luminance = color => {
    if (!/^#[0-9a-f]{6}$/i.test(color)) throw Error('Team ring colors must be six-digit RGB');
    return [1, 3, 5].reduce((sum, offset, i) => {
      const channel = parseInt(color.slice(offset, offset + 2), 16) / 255;
      const linear = channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
      return sum + linear * [.2126, .7152, .0722][i];
    }, 0);
  };
  const x = luminance(a) + .05, y = luminance(b) + .05;
  return Math.max(x, y) / Math.min(x, y);
}

function blendedColor(front, back, alpha) {
  return '#' + [1, 3, 5].map(offset => {
    const over = parseInt(front.slice(offset, offset + 2), 16);
    const under = parseInt(back.slice(offset, offset + 2), 16);
    return Math.round(over * alpha + under * (1 - alpha)).toString(16).padStart(2, '0');
  }).join('');
}

function checkTeamRings(problems) {
  const context = vm.createContext({});
  vm.runInContext(read('js/render/map-units.js'), context);
  const { base } = vm.runInContext('MAP_UNITS', context);
  const contrasts = {}, patterns = new Set();
  for (const team of ['player', 'enemy', 'ally']) {
    // The map sets the dimmed-acted state for player units only.
    for (const acted of team === 'player' ? [false, true] : [false]) {
      const strokes = [];
      const ctx = { globalAlpha: 1, dash: [], save() {}, restore() {}, beginPath() {}, ellipse() {}, fill() {},
        setLineDash(dash) { this.dash = dash; },
        stroke() { strokes.push({ color: this.strokeStyle, alpha: this.globalAlpha, dash: this.dash }); } };
      base(ctx, { team }, 50, 50, 48, acted, false, true);
      const [back, signal] = strokes;
      const score = contrast(back.color, blendedColor(signal.color, back.color, signal.alpha));
      contrasts[team + (acted ? ' acted' : '')] = Number(score.toFixed(2));
      if (!acted) patterns.add(JSON.stringify(signal.dash));
      if (score < 4.5) problems.push(`${team}${acted ? ' acted' : ''}: ring contrast ${score.toFixed(2)}:1 (target 4.5:1)`);
    }
  }
  if (patterns.size < 3) problems.push('Team rings require separate patterns as well as color');
  return contrasts;
}

function readAvatar(id, problems) {
  const metadata = JSON.parse(fs.readFileSync(path.join(folder, id + '.json'), 'utf8'));
  const image = decodePNG(fs.readFileSync(path.join(folder, id + '.png')));
  const { cell, frames, fps, foot, flyer, hover, facesLeft, tiles } = metadata;
  if (![1, 2].includes(tiles) || cell !== 256 * tiles || image.width !== cell * 8 || image.height !== cell) {
    problems.push(`${id}: expected an eight-cell row of 256 px cells, or 512 px for 2×2 units`);
    return null;
  }
  if (largeAvatars.has(id) && tiles !== 2) problems.push(`${id}: expected a 2×2 avatar footprint`);
  for (const [name, group] of Object.entries(frameGroups)) {
    if (JSON.stringify(frames?.[name]) !== JSON.stringify(group)) problems.push(`${id}: invalid ${name} frame indices`);
  }
  if (fps?.idle !== 4 || fps?.move !== 8 || foot?.length !== 2 ||
      !foot.every(value => Number.isFinite(value) && value >= 0 && value <= 1) ||
      typeof flyer !== 'boolean' || typeof facesLeft !== 'boolean' || !Number.isFinite(hover) || hover < 0) {
    problems.push(`${id}: invalid playback or anchor metadata`);
  }
  const measured = Array.from({ length: 8 }, (_, index) => measureFrame(image, cell, index));
  for (const [index, frame] of measured.entries()) {
    const coverage = frame.mask.reduce((sum, value) => sum + value, 0) / frame.mask.length;
    if (coverage < .08 || coverage > .83 || frame.minX === 0 || frame.maxX === cell - 1 ||
        frame.minY === 0 || frame.maxY === cell - 1) {
      problems.push(`${id}: cell ${index} has clipped or unusable silhouette at 48 px (${Math.round(coverage * 100)}% ink)`);
    }
  }
  const idle = measured.slice(0, 4);
  const jitter = key => Math.max(...idle.map(frame => frame[key])) - Math.min(...idle.map(frame => frame[key]));
  if (jitter('centerX') > 3 || jitter('maxY') > 3) {
    problems.push(`${id}: idle jitter ${jitter('centerX')} px at center / ${jitter('maxY')} px at feet (limit 3 px)`);
  }
  return measured[0].mask;
}

function run() {
  const ids = process.argv.length > 2 ? process.argv.slice(2) : initialRoster();
  const problems = [], masks = new Map(), missing = [];
  for (const id of ids) {
    if (!fs.existsSync(path.join(folder, id + '.png'))) {
      missing.push(id);
      continue;
    }
    try {
      const mask = readAvatar(id, problems);
      if (mask) masks.set(id, mask);
    } catch (error) {
      problems.push(`${id}: ${error.message}`);
    }
  }
  const list = [...masks];
  list.forEach(([id, mask], i) => {
    for (const [other, otherMask] of list.slice(i + 1)) {
      const similarity = overlap(mask, otherMask);
      if (similarity >= .85) problems.push(`${id}/${other}: near-identical 48 px silhouettes (${similarity.toFixed(2)} overlap)`);
    }
  });

  const assetSource = read('js/render/assets.js');
  const boardSource = read('js/render/board3d.js');
  if (/FIELD_ART\??\.tile\(/.test(assetSource + boardSource) && /\bfillText\s*\(/.test(read('js/render/field-art.js'))) {
    problems.push('Terrain texture path draws glyph labels');
  }
  let contrasts = {};
  try {
    contrasts = checkTeamRings(problems);
  } catch (error) {
    problems.push(`Dedicated SD ring check: ${error.message}`);
  }
  return { ids: ids.length, checked: masks.size, missing, contrasts, problems };
}

if (require.main === module) {
  const result = run();
  console.log(JSON.stringify(result, null, 2));
  if (result.missing.length || result.problems.length) process.exitCode = 1;
}
module.exports = { contrast, overlap, measureFrame };
