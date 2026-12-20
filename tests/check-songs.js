// Checks every song: complete bars, voices that stay in time, and notes inside the singers' reach.
// Run with: node tests/check-songs.js
const fs = require("fs"), path = require("path");
const source = fs.readFileSync(path.join(__dirname, "..", "lagu.js"), "utf8");
const { INDONESIA, DUNIA, SONGS } = new Function(source + "; return { INDONESIA, DUNIA, SONGS };")();
const LOW = [40, 45, 53, 57], HIGH = [62, 69, 79, 81]; // bass, tenor, alto, soprano
let faults = 0;
for (const s of SONGS) {
  const found = [];
  if (s.bad) found.push("notation:" + s.bad);
  s.tracks.forEach((track, v) => track.forEach((e, i) => {
    if (e.midi < LOW[v] || e.midi > HIGH[v]) found.push(`voice ${v} note ${e.midi} out of range at beat ${e.at}`);
    if (e.vowel < 0) found.push(`voice ${v} unknown vowel at beat ${e.at}`);
    if (i && track[i - 1].at + track[i - 1].dur > e.at + 1e-6) found.push(`voice ${v} overlaps at beat ${e.at}`);
  }));
  if (new Set(SONGS.map(x => x.name)).size !== SONGS.length) found.push("duplicate title");
  if (found.length) { faults++; console.log(`${s.name}: ${found.slice(0, 4).join("; ")}`); }
}
console.log(`${INDONESIA.length} Indonesian songs, ${DUNIA.length} world songs, ${faults} with faults`);
process.exit(faults ? 1 : 0);
