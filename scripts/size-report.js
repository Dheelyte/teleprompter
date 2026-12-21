// Records build download sizes and flags any increase over 2 MB (Stage 7 budget).
// Usage (from the repo root): node scripts/size-report.js <platform> <version> <bytes>
//   Android: bytes = `bundletool get-size total --apks=app.apks` (max download size)
//   iOS: bytes = App Store Connect → TestFlight → Build → "App Store File Sizes" (largest device)
const fs = require('fs');
const path = require('path');

const LIMIT_BYTES = 2 * 1024 * 1024;
const FILE = path.resolve('docs/release/sizes.csv');

function parse(csv) {
  return csv
    .trim()
    .split('\n')
    .slice(1)
    .filter(Boolean)
    .map((l) => {
      const [date, platform, version, bytes] = l.split(',');
      return { date, platform, version, bytes: Number(bytes) };
    });
}

/** Compares a new size with the previous one for the same platform. */
function compare(rows, platform, bytes) {
  const prev = rows.filter((r) => r.platform === platform).at(-1);
  if (!prev) return { delta: 0, flagged: false, previous: null };
  const delta = bytes - prev.bytes;
  return { delta, flagged: delta > LIMIT_BYTES, previous: prev };
}

function main(argv) {
  const [platform, version, bytesArg] = argv;
  const bytes = Number(bytesArg);
  if (!['ios', 'android'].includes(platform) || !version || !Number.isFinite(bytes)) {
    console.error('Usage: node scripts/size-report.js <ios|android> <version> <bytes>');
    return 1;
  }
  const csv = fs.existsSync(FILE) ? fs.readFileSync(FILE, 'utf8') : 'date,platform,version,bytes\n';
  const result = compare(parse(csv), platform, bytes);
  const line = `${new Date().toISOString().slice(0, 10)},${platform},${version},${bytes}\n`;
  fs.writeFileSync(FILE, csv.endsWith('\n') ? csv + line : `${csv}\n${line}`);
  const mb = (n) => (n / 1024 / 1024).toFixed(2);
  console.log(
    `${platform} ${version}: ${mb(bytes)} MB (${result.delta >= 0 ? '+' : ''}${mb(result.delta)} MB)`,
  );
  if (result.flagged) {
    console.log(
      `FLAG: grew by more than 2 MB since ${result.previous.version}. Explain it in the release notes.`,
    );
    return 2;
  }
  return 0;
}

module.exports = { compare, parse, LIMIT_BYTES };
if (require.main === module) process.exitCode = main(process.argv.slice(2));
