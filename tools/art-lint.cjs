// V4 painted-cinema palette bands. Run with node or bun, optionally passing PNG paths.
const fs = require('node:fs');
const path = require('node:path');
const { decodePNG } = require('./verify.cjs');

const root = path.resolve(__dirname, '..');
const bands = {
  world:    { minSaturation: .20, minSpread: .24, minEdges: .035, maxEdges: .70, maxPaper: .55 },
  portrait: { minSaturation: .17, minSpread: .25, minEdges: .040, maxEdges: .75, maxPaper: .55 },
  unit:     { minSaturation: .14, minSpread: .23, minEdges: .055, maxEdges: .85, maxPaper: .58 },
  material: { minSaturation: .08, minSpread: .12, minEdges: .020, maxEdges: .80, maxPaper: .65 },
};
const folders = {
  key: 'world', battle: 'world', backgrounds: 'world', battle_layers: 'world', events: 'world',
  portraits: 'portrait', cutins: 'portrait', units: 'unit', 'map-units': 'unit', rigs: 'unit',
  tiles: 'material', materials: 'material',
};
const isPaint = file => /\.png$/i.test(file) && !/_(?:h|n|roughness|normal)\.png$/i.test(file);
const shipAssets = () => Object.keys(folders).flatMap(key => {
  const folder = path.join(root, 'assets', key);
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder, { withFileTypes: true }).filter(item => item.isFile() && isPaint(item.name))
    .map(item => path.join(folder, item.name));
});
function metrics({ width, height, data }, ignoreMatte = false) {
  // One regular sampling lattice per asset preserves comparable edge measurements.
  const step = Math.max(1, Math.ceil(Math.max(width, height) / 256));
  const valueCounts = new Uint32Array(256);
  const previous = new Float32Array(Math.ceil(width / step));
  previous.fill(-1);
  const matte = [data[0], data[1], data[2]];
  // Original opaque sprite sheets use a nearly uniform charcoal key color.
  const keyMatte = ignoreMatte && data[3] >= 128 && Math.max(...matte) < 73;
  let pixels = 0, saturation = 0, edges = 0, pairs = 0, paper = 0;
  for (let y = 0; y < height; y += step) {
    let left = -1;
    for (let x = 0, i = 0; x < width; x += step, i++) {
      const offset = (y * width + x) * 4;
      const r = data[offset], g = data[offset + 1], b = data[offset + 2];
      const masked = data[offset + 3] < 128 || (keyMatte &&
        Math.max(Math.abs(r - matte[0]), Math.abs(g - matte[1]), Math.abs(b - matte[2])) <= 9);
      if (masked) {
        previous[i] = left = -1;
        continue;
      }
      const value = Math.max(r, g, b), chroma = value ? (value - Math.min(r, g, b)) / value : 0;
      const luma = (.2126 * r + .7152 * g + .0722 * b) / 255;
      for (const neighbor of [left, previous[i]]) if (neighbor >= 0) {
        pairs++;
        if (Math.abs(luma - neighbor) > .085) edges++;
      }
      previous[i] = left = luma;
      saturation += chroma;
      valueCounts[Math.round(luma * 255)]++;
      if (r >= g && g > b && luma > .56 && g - b >= 8 && chroma < .37) paper++;
      pixels++;
    }
  }
  if (!pixels) throw new Error('No visible painted pixels');
  const percentile = quantile => {
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      sum += valueCounts[i];
      if (sum >= pixels * quantile) return i / 255;
    }
  };
  return { saturation: saturation / pixels, spread: percentile(.90) - percentile(.10),
    edges: pairs ? edges / pairs : 0, paper: paper / pixels };
}
function review(file) {
  const parts = path.relative(root, file).split(path.sep);
  const group = folders[parts[1]] || 'world';
  const band = bands[group];
  const report = metrics(decodePNG(fs.readFileSync(file)), group === 'unit');
  const issues = [];
  if (report.saturation < band.minSaturation) issues.push('low saturation');
  if (report.spread < band.minSpread) issues.push('narrow value span');
  if (report.edges < band.minEdges || report.edges > band.maxEdges) issues.push('edge density');
  if (report.paper > band.maxPaper) issues.push('cream/amber wash');
  return { ...report, issues };
}

if (require.main === module) {
  const files = process.argv.length > 2 ? process.argv.slice(2).map(arg => path.resolve(arg)) : shipAssets();
  let flagged = 0;
  for (const file of files) {
    try {
      const result = review(file);
      if (!result.issues.length && process.argv.length === 2) continue;
      if (result.issues.length) flagged++;
      const number = key => result[key].toFixed(3);
      console.log(`${path.relative(root, file)} | sat ${number('saturation')} | value ${number('spread')} | edges ${number('edges')} | paper ${number('paper')} | ${result.issues.join(', ') || 'pass'}`);
    } catch (error) {
      flagged++;
      console.error(`${path.relative(root, file)} | ${error.message}`);
    }
  }
  console.log(`${files.length} checked, ${flagged} flagged. Review composition, originality, and baked markers by eye.`);
  if (flagged || files.length === 0) process.exitCode = 1;
}

module.exports = { metrics, review };
