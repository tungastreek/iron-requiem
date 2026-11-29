// Normalize an M-01 SD avatar sheet, then rebuild the runtime metadata and file:// assets.
// Usage: bun tools/import-assets.cjs map-units <id> <source.png> [--flyer] [--large]
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');
const { decodePNG } = require('./verify.cjs');

const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const crcTable = Array.from({length:256}, (_, seed) => {
  let crc = seed;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  return crc;
});

function chunk(label, data) {
  const type = Buffer.from(label, 'ascii');
  const header = Buffer.alloc(8);
  header.writeUInt32BE(data.length);
  type.copy(header, 4);
  let crc = -1;
  for (const part of [type, data]) for (const byte of part) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  const trailer = Buffer.alloc(4);
  trailer.writeUInt32BE((crc ^ -1) >>> 0);
  return Buffer.concat([header, data, trailer]);
}

function encodePNG(w, h, pixels) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w);
  header.writeUInt32BE(h,4);
  header[8] = 8;
  header[9] = 6;
  const stride = w * 4;
  const raw = Buffer.alloc((stride+1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (stride + 1);
    raw[row] = 1; // Sub filter keeps repeated colors compact.
    for (let x = 0; x < stride; x++) {
      raw[row+1+x] = (pixels[y * stride + x] - (x < 4 ? 0 : pixels[y * stride + x - 4])) & 255;
    }
  }
  return Buffer.concat([signature, chunk('IHDR',header), chunk('IDAT',zlib.deflateSync(raw)), chunk('IEND',Buffer.alloc(0))]);
}

// Generated sheets sometimes carry a long muzzle or wing past the exact grid cut.
// Snap each divider to the nearest clear gutter without cropping part of a pose.
function rowCuts(image, cols, top, bottom) {
  const width = image.width / cols;
  const scan = x => {
    for (let y = top; y < bottom; y++) if (image.data[(y * image.width + x) * 4 + 3] >= 40) return false;
    return true;
  };
  const cuts = [0];
  for (let col = 1; col < cols; col++) {
    const cut = Math.round(width * col);
    let best = cut;
    for (let delta = 0; delta < width * .09; delta++) {
      const options = [cut-delta,cut+delta];
      const gap = options.find(x => scan(x-1) && scan(x));
      if (gap !== undefined) { best = gap; break; }
    }
    cuts.push(best);
  }
  cuts.push(image.width);
  return cuts;
}

function sourceBounds(image, index, cols, rows, gutters) {
  const col = index % cols, row = Math.floor(index / cols);
  const [left,right] = gutters[row].slice(col,col+2);
  const top = Math.round(image.height * row / rows), bottom = Math.round(image.height * (row+1) / rows);
  let minX = right, minY = bottom, maxX = left-1, maxY = top-1, present = 0;
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
    if (image.data[(y * image.width + x) * 4 + 3] < 40) continue;
    minX = Math.min(minX,x); minY = Math.min(minY,y);
    maxX = Math.max(maxX,x); maxY = Math.max(maxY,y);
    present++;
  }
  const area = (right-left) * (bottom-top);
  if (present < area * .02 || present > area * .90 ||
    minX === left || minY === top || maxX === right-1 || maxY === bottom-1) {
    throw new Error(`Frame ${index} needs one complete transparent pose with padding inside its cell.`);
  }
  return { x:minX, y:minY, w:maxX-minX+1, h:maxY-minY+1 };
}

// Two distinct poses can share an X coordinate when a sword or wing reaches
// diagonally into the gutter. Keep the full alpha components in that case.
function componentBounds(image, cols, rows) {
  const {width, height, data} = image;
  const labels = new Int32Array(width * height);
  const queue = new Int32Array(labels.length);
  const components = [null];
  for (let start = 0; start < labels.length; start++) {
    if (labels[start] || data[start * 4 + 3] < 40) continue;
    let size = 0, cursor = 0, left = width, right = -1, top = height, bottom = -1;
    const label = components.length;
    const visit = index => {
      if (labels[index] || data[index * 4 + 3] < 40) return;
      queue[size++] = index;
      labels[index] = label;
    };
    visit(start);
    while (cursor < size) {
      const index = queue[cursor++];
      const x = index % width, y = Math.floor(index / width);
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
      if (x > 0) visit(index - 1);
      if (x + 1 < width) visit(index + 1);
      if (y > 0) visit(index - width);
      if (y + 1 < height) visit(index + width);
    }
    components.push({label, size, left, right, top, bottom});
  }
  const colWidth = width / cols, rowHeight = height / rows;
  const dominantSize = colWidth * rowHeight * .03;
  const bounds = new Array(8).fill(null);
  const frames = new Int8Array(components.length).fill(-1);
  const slotFor = component => Math.floor((component.left + component.right) / 2 / colWidth) +
    cols * Math.floor((component.top + component.bottom) / 2 / rowHeight);
  for (const component of components.slice(1)) {
    if (component.size < dominantSize) continue;
    const slot = slotFor(component);
    if (bounds[slot]) throw new Error('Overlapping cells need eight distinct complete alpha silhouettes.');
    bounds[slot] = {...component};
    frames[component.label] = slot;
  }
  if (bounds.some(box => !box)) throw new Error('Overlapping cells need eight distinct complete alpha silhouettes.');
  for (const component of components.slice(1)) {
    if (frames[component.label] >= 0 || component.size < 20) continue;
    const slot = slotFor(component), box = bounds[slot];
    if (component.size < box.size * .002) continue;
    const xGap = Math.max(0, component.left - box.right, box.left - component.right);
    const yGap = Math.max(0, component.top - box.bottom, box.top - component.bottom);
    if (Math.hypot(xGap, yGap) > Math.min(colWidth, rowHeight) * .12) continue;
    frames[component.label] = slot;
    box.left = Math.min(box.left, component.left); box.right = Math.max(box.right, component.right);
    box.top = Math.min(box.top, component.top); box.bottom = Math.max(box.bottom, component.bottom);
  }
  return {labels, frames, bounds:bounds.map(box => ({
    x:box.left, y:box.top, w:box.right-box.left+1, h:box.bottom-box.top+1,
  }))};
}

function normalizeMapUnits(image, { large = false, flyer = false } = {}) {
  const aspect = image.width / image.height;
  const [cols, rows] = aspect > 5 ? [8,1] : [4,2];
  if (aspect < 1.3 || image.width < 512) throw new Error('Expected a row of eight frames or a 4×2 sprite atlas.');
  const cell = large ? 512 : 256;
  const out = new Uint8Array(cell * cell * 8 * 4);
  const gutters = Array.from({length:rows}, (_, i) => rowCuts(image,cols,Math.round(image.height * i / rows),Math.round(image.height * (i+1) / rows)));
  let bounds, components;
  try {
    bounds = Array.from({length:8}, (_, i) => sourceBounds(image,i,cols,rows,gutters));
  } catch (error) {
    try { components = componentBounds(image,cols,rows); }
    catch { throw error; }
    bounds = components.bounds;
  }
  const scale = cell * .84 / Math.max(...bounds.map(b => Math.max(b.w,b.h)));
  const foot = [.5,.92];
  for (const [frame, rect] of bounds.entries()) {
    const w = Math.round(rect.w * scale), h = Math.round(rect.h * scale);
    const startX = frame * cell + Math.round(cell * foot[0] - w / 2);
    const startY = Math.round(cell * foot[1]) - h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sy = rect.y + Math.floor((y + .5) * rect.h / h);
      const sx = rect.x + Math.floor((x + .5) * rect.w / w);
      const src = (sy * image.width + sx) * 4;
      if (components && components.frames[components.labels[src / 4]] !== frame) continue;
      const dst = ((startY+y) * cell * 8 + startX+x) * 4;
      out.set(image.data.subarray(src,src+4), dst);
    }
  }
  const metadata = {
    cell, frames:{idle:[0,1,2,3],move:[4,5],attack:[6],hurt:[7]},
    fps:{idle:4,move:8}, foot, flyer, hover:flyer ? .18 : 0, facesLeft:false, tiles:large ? 2 : 1,
  };
  return { png:encodePNG(cell * 8,cell,out), metadata };
}

function main(args) {
  const [group, id, source, ...flags] = args;
  if (group !== 'map-units' || !/^[a-z][a-z0-9_]*$/.test(id || '') || !source ||
      flags.some(flag => !['--large','--flyer','--defer-build'].includes(flag))) {
    throw new Error('Usage: bun tools/import-assets.cjs map-units <id> <source.png> [--flyer] [--large] [--defer-build]');
  }
  const bytes = fs.readFileSync(source);
  if (!bytes.subarray(0,8).equals(signature) || bytes[28] !== 0) {
    throw new Error('Use a non-interlaced 8-bit RGBA PNG with transparent poses.');
  }
  const { png, metadata } = normalizeMapUnits(decodePNG(bytes), { large:flags.includes('--large'), flyer:flags.includes('--flyer') });
  const root = path.join(__dirname,'..');
  const destination = path.join(root,'assets','map-units');
  fs.mkdirSync(destination,{recursive:true});
  fs.writeFileSync(path.join(destination,id+'.png'),png);
  fs.writeFileSync(path.join(destination,id+'.json'),JSON.stringify(metadata,null,2)+'\n');
  if (!flags.includes('--defer-build')) execFileSync('python3',[path.join(__dirname,'build_offline.py')],{stdio:'inherit'});
  console.log(`Imported ${id} · ${metadata.cell * 8} × ${metadata.cell} · eight poses`);
}

module.exports = { normalizeMapUnits };
if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
