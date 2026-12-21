// Reads the character map (cmap) of every bundled font and writes the code
// points each family covers in ALL its weights to src/ui/fontCoverage.json.
// Text with any character outside a family's coverage is drawn in the system
// font instead, so it never mixes fonts. Run from the repo root after changing
// assets/fonts: node scripts/gen-font-coverage.js
const fs = require('fs');
const path = require('path');

const FAMILIES = {
  atkinson: [
    'AtkinsonHyperlegibleNext-Regular.ttf',
    'AtkinsonHyperlegibleNext-Medium.ttf',
    'AtkinsonHyperlegibleNext-SemiBold.ttf',
  ],
  barlow: ['BarlowCondensed-SemiBold.ttf', 'BarlowCondensed-Bold.ttf'],
};

function tableOffset(buf, tag) {
  const numTables = buf.readUInt16BE(4);
  for (let i = 0; i < numTables; i++) {
    const rec = 12 + i * 16;
    if (buf.toString('latin1', rec, rec + 4) === tag) return buf.readUInt32BE(rec + 8);
  }
  throw new Error(`no ${tag} table`);
}

/** Returns the set of code points that map to a real glyph. */
function codePoints(buf) {
  const cmap = tableOffset(buf, 'cmap');
  const n = buf.readUInt16BE(cmap + 2);
  const subtables = [];
  for (let i = 0; i < n; i++) {
    const r = cmap + 4 + i * 8;
    subtables.push({
      platform: buf.readUInt16BE(r),
      encoding: buf.readUInt16BE(r + 2),
      offset: cmap + buf.readUInt32BE(r + 4),
    });
  }
  const pick =
    subtables.find((s) => s.platform === 3 && s.encoding === 10) ??
    subtables.find((s) => s.platform === 0 && buf.readUInt16BE(s.offset) === 12) ??
    subtables.find((s) => s.platform === 3 && s.encoding === 1) ??
    subtables.find((s) => s.platform === 0);
  if (!pick) throw new Error('no Unicode cmap');
  const o = pick.offset;
  const format = buf.readUInt16BE(o);
  const out = new Set();
  if (format === 12) {
    const groups = buf.readUInt32BE(o + 12);
    for (let g = 0; g < groups; g++) {
      const r = o + 16 + g * 12;
      const start = buf.readUInt32BE(r);
      const end = buf.readUInt32BE(r + 4);
      const glyph = buf.readUInt32BE(r + 8);
      for (let c = start; c <= end; c++) if (glyph + (c - start) !== 0) out.add(c);
    }
  } else if (format === 4) {
    const segX2 = buf.readUInt16BE(o + 6);
    const ends = o + 14;
    const starts = ends + segX2 + 2;
    const deltas = starts + segX2;
    const rangeOffsets = deltas + segX2;
    for (let s = 0; s < segX2 / 2; s++) {
      const end = buf.readUInt16BE(ends + s * 2);
      const start = buf.readUInt16BE(starts + s * 2);
      const delta = buf.readInt16BE(deltas + s * 2);
      const ro = buf.readUInt16BE(rangeOffsets + s * 2);
      for (let c = start; c <= end && c !== 0xffff; c++) {
        let glyph;
        if (ro === 0) glyph = (c + delta) & 0xffff;
        else {
          const at = rangeOffsets + s * 2 + ro + (c - start) * 2;
          glyph = buf.readUInt16BE(at);
          if (glyph !== 0) glyph = (glyph + delta) & 0xffff;
        }
        if (glyph !== 0) out.add(c);
      }
    }
  } else {
    throw new Error(`unsupported cmap format ${format}`);
  }
  return out;
}

/** Sorted code points → [[start, end], …]. */
function toRanges(points) {
  const sorted = [...points].sort((a, b) => a - b);
  const ranges = [];
  for (const c of sorted) {
    const last = ranges[ranges.length - 1];
    if (last && c === last[1] + 1) last[1] = c;
    else ranges.push([c, c]);
  }
  return ranges;
}

function familyCoverage(dir, files) {
  let common = null;
  for (const f of files) {
    const pts = codePoints(fs.readFileSync(path.join(dir, f)));
    common = common === null ? pts : new Set([...common].filter((c) => pts.has(c)));
  }
  return toRanges(common);
}

function computeCoverage(dir = path.resolve('assets/fonts')) {
  const out = {};
  for (const [family, files] of Object.entries(FAMILIES)) out[family] = familyCoverage(dir, files);
  return out;
}

function main() {
  const out = computeCoverage();
  const file = path.resolve('src/ui/fontCoverage.json');
  fs.writeFileSync(file, `${JSON.stringify(out)}\n`);
  for (const [k, v] of Object.entries(out)) {
    const count = v.reduce((n, [a, b]) => n + b - a + 1, 0);
    console.log(`${k}: ${count} code points in ${v.length} ranges`);
  }
}

module.exports = { codePoints, toRanges, computeCoverage };
if (require.main === module) {
  try {
    main();
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  }
}
