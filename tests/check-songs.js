// Checks every song: complete bars, voices that stay in time, notes inside the singers' reach,
// at least one song for each of Indonesia's 38 provinces, and every other song in exactly one category.
// Run with: node tests/check-songs.js
const fs = require("fs"), path = require("path");
const source = fs.readFileSync(path.join(__dirname, "..", "lagu.js"), "utf8");
const { INDONESIA, SONGS, SETS } = new Function(source + "; return { INDONESIA, SONGS, SETS };")();
const LOW = [40, 45, 53, 57], HIGH = [62, 69, 79, 81]; // bass, tenor, alto, soprano
let faults = 0;
const report = text => { faults++; console.log(text); };

for (const s of SONGS) {
  if (s.bad) report(`${s.name}: notation${s.bad}`);
  s.tracks.forEach((track, v) => track.forEach((e, i) => {
    if (e.midi < LOW[v] || e.midi > HIGH[v]) report(`${s.name}: voice ${v} note ${e.midi} out of range at beat ${e.at}`);
    if (e.vowel < 0) report(`${s.name}: voice ${v} unknown vowel at beat ${e.at}`);
    if (i && track[i - 1].at + track[i - 1].dur > e.at + 1e-6) report(`${s.name}: voice ${v} overlaps at beat ${e.at}`);
  }));
}
if (new Set(SONGS.map(s => s.name)).size !== SONGS.length) report("two songs share a title");

// The wording each province is credited with in a song's "by" line
const PROVINCES = ["Aceh", "Sumatera Utara", "Sumatera Barat", "Riau", "Kepulauan Riau", "Jambi", "Sumatera Selatan", "Bangka Belitung", "Bengkulu", "Lampung", "Banten", "Jakarta", "Jawa Barat", "Jawa Tengah", "Yogyakarta", "Jawa Timur", "Bali", "Nusa Tenggara Barat", "Nusa Tenggara Timur", "Kalimantan Barat", "Kalimantan Tengah", "Kalimantan Selatan", "Kalimantan Timur", "Kalimantan Utara", "Sulawesi Utara", "Gorontalo", "Sulawesi Tengah", "Sulawesi Barat", "Sulawesi Selatan", "Sulawesi Tenggara", "Maluku", "Maluku Utara", "Papua", "Papua Barat", "Papua Barat Daya", "Papua Tengah", "Papua Pegunungan", "Papua Selatan"];
for (const p of PROVINCES) {
  const longer = PROVINCES.filter(q => q !== p && q.startsWith(p + " ")); // "Papua" must not count "Papua Barat"
  const own = by => by.includes(p) && !longer.some(q => by.includes(q)) && !(p === "Riau" && by.replace("Kepulauan Riau", "").indexOf("Riau") < 0);
  if (!INDONESIA.some(s => own(s.by))) report(`no song for ${p}`);
}
// Each song outside Indonesia sits in exactly one category of the list
const listed = SETS.flatMap(([, list]) => list);
for (const s of SONGS) { const n = listed.filter(x => x === s).length; if (n !== 1) report(`${s.name}: listed ${n} times`); }
if (listed.some(s => !s)) report("a category names a song that does not exist");
console.log(SETS.map(([kind, list]) => `${kind} ${list.length}`).join(", ") + `; ${SONGS.length} songs, ${faults} faults`);
process.exit(faults ? 1 : 0);
