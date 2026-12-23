"use strict";
/* Songs for the quartet: regional songs of Indonesia and well-known songs from elsewhere.
   Only tunes that are traditional, very old, or written for this page. Loaded before the main script. */
const VOWELS = "uoaei";
// "G4*1.5" is a note with its length in beats, "r" a rest. Voices run bass, tenor, alto, soprano.
const bars = (...b) => b.join(" ");
const rep = (s, n) => Array(n).fill(s).join(" ");
// Off-beat chords (krontjong feel), waltz chords on beats 2 and 3, and waltz bass on beat 1
const off = s => s.split(" ").map(n => `r*.5 ${n}*.5`).join(" ");
const pah = s => s.split(" ").map(n => { const [x, y = x] = n.split("/"); return `r ${x} ${y}`; }).join(" ");
const oom = s => s.split(" ").map(n => `${n} r*2`).join(" ");
// Not angka to notes: "5*.5" with do at a given note; ' marks the octave above, , the octave below
const DEG = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 }, NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"];
const angka = (s, tonic) => s.trim().split(/\s+/).map(t => { const [n, d] = t.split("*"); if (n === "r") return t; const m = tonic + DEG[n[0]] + (n[1] === "'" ? 12 : n[1] === "," ? -12 : 0); return NAMES[m % 12] + (Math.floor(m / 12) - 1) + (d ? "*" + d : ""); }).join(" ");

/* ---------- Arranger ----------
   Turns a tune in not angka plus one chord list into four voices.
   Tune: do = 1; ' octave up, , octave down, # sharp; "." holds, "0" rests; [a b] share one beat, (a b) share half of that.
   Chords are written as if do = C, one bar between bars, split evenly inside a bar; "-" vamps on the home chord. */
const ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUAL = { "": [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], 5: [0, 7] };
function tune(text, beats) {
  const ev = []; let at = 0, bad = "";
  const put = (tok, dur) => {
    if (tok === "." && ev.length) ev[ev.length - 1].dur += dur;
    else if (tok !== "0") { const m = /^([1-7])([',]?)(#?)$/.exec(tok); if (m) ev.push({ at, dur, deg: DEG[m[1]] + (m[2] === "'" ? 12 : m[2] ? -12 : 0) + (m[3] ? 1 : 0) }); else bad += " ?" + tok; }
    at += dur;
  };
  text.split("|").forEach((bar, n) => {
    const t0 = at;
    bar.match(/\[[^\]]*\]|\S+/g).forEach(t => {
      if (t[0] !== "[") return put(t, 1);
      const it = t.slice(1, -1).match(/\([^)]*\)|\S+/g);
      it.forEach(u => u[0] === "(" ? u.slice(1, -1).trim().split(/\s+/).forEach((w, _, a) => put(w, 1 / it.length / a.length)) : put(u, 1 / it.length));
    });
    if (Math.abs(at - t0 - beats) > 1e-6) bad += ` bar${n}=${at - t0}`;
  });
  return { ev, len: at, bad };
}
function arrange({ name, by, bpm, to, beats = 4, mel, ch, vow, styles = ["oom"], tuned }) {
  const T = tuned || tune(mel, beats), home = ch.trim().split(/[|\s]+/).pop(), out = [[], [], [], []], segs = []; let bad = T.bad;
  ch.split("|").forEach((bar, n) => { const c = bar.trim().split(/\s+/); c.forEach((x, k) => segs.push({ at: n * beats + k * beats / c.length, dur: beats / c.length, name: x === "-" ? home : x })); });
  if (segs.length && Math.abs(segs[segs.length - 1].at + segs[segs.length - 1].dur - T.len) > 1e-6) bad += ` chords=${(segs[segs.length - 1].at + segs[segs.length - 1].dur) / beats} bars=${T.len / beats}`;
  segs.forEach(s => {
    const m = /^([A-G])(#?)(m7|m|7|5)?$/.exec(s.name), root = (ROOT[m[1]] + (m[2] ? 1 : 0) + to) % 12;
    s.root = root; s.third = QUAL[m[3] || ""][1]; s.pcs = QUAL[m[3] || ""].map(x => (x + root) % 12);
    const over = T.ev.filter(e => e.at < s.at + s.dur && e.at + e.dur > s.at).map(e => e.deg + to); s.roof = over.length ? Math.min(...over) : 70;
  });
  const total = T.len * styles.length, lastNote = T.ev[T.ev.length - 1], endBar = Math.floor(lastNote.at / beats) * beats;
  let pb = 48, pt = 57, pa = 64, flip = 0;
  styles.forEach((style, r) => {
    const base = r * T.len, closing = r === styles.length - 1;
    T.ev.forEach((e, n) => out[3].push({ at: base + e.at, dur: closing && n === T.ev.length - 1 ? T.len - e.at : e.dur, midi: e.deg + to }));
    segs.forEach(s => {
      const at = base + s.at, put = (v, o, d, m) => out[v].push({ at: at + o, dur: d, midi: m });
      let lo = null; for (let b = 40; b <= 55; b++) if (b % 12 === s.root && (lo === null || Math.abs(b - pb) + .5 * Math.abs(b - 47) < Math.abs(lo - pb) + .5 * Math.abs(lo - 47))) lo = b; pb = lo;
      const fifth = b => b + 7 > 55 ? b - 5 : b - 5 >= 41 && b > 48 ? b - 5 : b + 7, mode = closing && s.at >= endBar ? "hold" : style;
      let five = fifth(lo);
      const floor = Math.max(lo, five) + 2; // the tenor stays above the bass
      const drop = low => { if (low <= Math.max(lo, five) && lo - 12 >= 40) { lo -= 12; pb = lo; five = fifth(lo); } }; // or the bass goes down an octave
      let best = null;
      for (let t = 50; t <= 65; t++) if (s.pcs.includes(t % 12)) for (let a = Math.max(t + 1, 55); a <= 74; a++) if (s.pcs.includes(a % 12)) {
        const has = [t % 12, a % 12, s.root], c = Math.abs(t - pt) + Math.abs(a - pa) + .35 * Math.abs(t - 57) + .35 * Math.abs(a - 64) + (has.includes(s.pcs[1]) ? 0 : 5) + (s.pcs[3] === undefined || has.includes(s.pcs[3]) ? 0 : 1.5) + (a >= s.roof ? 30 + a - s.roof : 0) + (a - t > 12 ? 4 : 0) + (t % 12 === a % 12 ? 4 : 0) + (t < floor ? 5 : 0);
        if (!best || c < best.c) best = { c, t, a };
      }
      // A second shape of the same chord, so the tenor and alto step up and down on its beats instead of standing still
      let alt = null;
      for (let t = Math.max(50, floor); t <= 65; t++) if (s.pcs.includes(t % 12)) for (let a = Math.max(t + 1, 55); a <= 74; a++) if (s.pcs.includes(a % 12) && (t !== best.t || a !== best.a)) {
        const has = [t % 12, a % 12, s.root], dt = t - best.t, da = a - best.a, c = .6 * Math.abs(Math.abs(dt) + Math.abs(da) - 4) + (dt * da < 0 ? -1 : 0) + (Math.abs(dt) > 5 || Math.abs(da) > 5 ? 3 : 0) + (has.includes(s.pcs[1]) ? 0 : 5) + (a >= s.roof ? 14 + a - s.roof : 0) + (a - t > 12 ? 4 : 0) + (t % 12 === a % 12 ? 4 : 0);
        if (!alt || c < alt.c) alt = { c, t, a };
      }
      const shapes = [[best.t, best.a], alt && alt.c < 5 ? [alt.t, alt.a] : [best.t, best.a]], start = flip;
      const shape = j => { const sh = shapes[(start + j) % 2]; [pt, pa] = sh; flip = start + j + 1; return sh; }; // the j-th chord beat of this chord
      if (mode !== "arp") drop(Math.min(shapes[0][0], shapes[1][0]));
      if (mode === "hold") {
        put(0, 0, s.dur, lo);
        if (closing && s.at >= endBar || s.dur < 2) { const [t, a] = shape(0); put(1, 0, s.dur, t); put(2, 0, s.dur, a); return; }
        for (let j = 0; j < 2; j++) { const [t, a] = shape(j); put(1, j * s.dur / 2, s.dur / 2, t); put(2, j * s.dur / 2, s.dur / 2, a); } return;
      }
      if (mode === "arp") {
        const under = top => { const o = []; for (let m = 48; m <= 69; m++) if (s.pcs.includes(m % 12) && m < top) o.push(m); const up = o.filter(m => m >= floor); return (up.length >= 2 ? up : o).slice(-3); };
        const [, a0] = shape(0); let a1 = s.dur >= 2 ? shape(1)[1] : a0, run = under(Math.min(a0, a1));
        if (run.length < 3 || run[0] < floor) { a1 = a0; run = under(a0); } // the alto stays put when a lower shape would leave the tenor no room
        drop(Math.min(...run)); put(0, 0, s.dur, lo);
        if (a1 === a0) put(2, 0, s.dur, a0); else { put(2, 0, s.dur / 2, a0); put(2, s.dur / 2, s.dur / 2, a1); }
        for (let k = 0; k < s.dur * 2; k++) put(1, k / 2, .5, run[[0, 1, 2, 1][k % 4] % run.length]); return;
      }
      let j = 0;
      for (let k = 0; k < s.dur; k++) {
        const pos = (s.at + k) % beats, down = beats === 3 ? pos === 0 : pos % 2 === 0;
        if (mode === "drum") { const [t, a] = shape(j++); put(0, k, down ? 1 : .5, down && k ? five : lo); put(1, k + .5, .5, t); if (!down) put(2, k, .5, a); else put(2, k + .5, .5, a); continue; }
        if (down || k === 0) put(0, k, 1, k === 0 ? lo : five);
        if (mode === "kron") { const [t, a] = shape(j++); put(1, k + .5, .5, t); put(2, k + .5, .5, a); }
        else if (!down) { const [t, a] = shape(j++); put(1, k, 1, t); put(2, k, 1, a); }
      }
    });
  });
  const line = ev => { let at = 0; const o = []; ev.filter(e => e.dur > 0).forEach(e => { if (e.at - at > 1e-6) o.push("r*" + (e.at - at)); o.push(`${NAMES[e.midi % 12]}${Math.floor(e.midi / 12) - 1}*${e.dur}`); at = e.at + e.dur; }); if (total - at > 1e-6) o.push("r*" + (total - at)); return o.join(" "); };
  return { name, by, bpm, meter: [beats, 0], home: to, key: to % 12, crisp: styles.includes("hold") || styles.includes("arp") ? [0, 0, 0, 0] : [1, 1, 1, 0], vow: ["", "", "", vow], parts: out.map(line), bad, notes: T.ev.length };
}

const INDONESIA = [
  { name: "Rasa Sayange", by: "Lagu rakyat Maluku", bpm: 98, key: 5, crisp: [1, 1, 1, 0], parts: (() => {
    const R = { s: "5 5 1' 7*.5 6*.5 5*.5 5*.5 3*.5 4*.5 5 1'*.5 7*.5 6*.5 6*.5 5*.5 4*.5 3*.5 4*.5 3*.5 1*.5 2*.5 2*.5 1*.5 7,*.5", a: "A4*2 A4*2 F4*2 A4*2 F4*2 F4 C4 E4 C4", t: "C4*2 C4*2 A3*2 C4*2 Bb3*2 A3 A3 Bb3 Bb3", b: "F3 C3 F3 C3 F3 C3 F3 A2 Bb2 D3 F3 C3 C3 C3" };
    const V = { s: "3*.5 5*.25 5*.25 5*.5 5*.5 6*.5 5*.5 5*.5 5*.5 4*.5 3*.25 1*.25 3*.5 1*.5 2*.5 3*.5 1*.5 1*.5 1*.5 4*.25 4*.25 4*.5 5*.5 4*.5 3*.5 1*.5 7,*.5 1*.5 2*.25 2*.25 2*.5 1*.5 7,*.5 1*.5", a: off("F4 F4 F4 F4 F4 C4 F4 C4 D4 D4 F4 C4 E4 C4 C4"), t: off("C4 C4 C4 C4 C4 A3 C4 A3 Bb3 Bb3 C4 Bb3 Bb3 Bb3 A3"), b: "F3 C3 F3 C3 F3 C3 C3 F3 Bb2 D3 F3 C3 C3 G2 C3" };
    const s = x => angka(x, 65), up = s("3*.5 4*.5");
    return [bars("r", R.b, "F3 C3", V.b, "F3", R.b, "F3*2"), bars("C4", R.t, "A3 r*.5 A3*.5", V.t, "C4", R.t, "A3*2"), bars("F4", R.a, "C4 r*.5 C4*.5", V.a, "F4", R.a, "C4*2"),
      bars(up, s(R.s), s("1 1*.5 1*.5"), s(V.s), up, s(R.s), "F4*2")];
  })(), vow: ["", "", "", (r => r + "auaauuiaaoeiaeuaaiauaauuuaaoeiaeeuai" + r)("aaaaeaaaaaaeeeiaoaauaaaaaae")] },
  { name: "Lir-Ilir", by: "Tembang dolanan Jawa", bpm: 84, key: 2, vow: ["", "", "", "ii" + "iiii" + "iiau" + "euui" + "iai" + "oooo" + "oaeu" + "eaea" + "aaa" + "ooaa" + "ooee" + "oiiu" + "iuu" + "uuee" + "oaoa" + "uooi" + "oooi" + "ooooi" + "oouii" + "eaii" + "iooo" + "ouao" + "oaoe" + "oeoo" + "euua" + "aeua" + "euue" + "aaaa" + "eo" + "ua" + "ooo" + "uuu" + "aa" + "iiiii" + "o"], parts: (() => {
    const e = s => s.split(" ").map(n => n + "*.5").join(" "); // a run of eighth notes
    const D = "D3 A2", Fs = "F#3 D3", Bm = "B2 F#3", A = "A2 E3";
    const line = bars(e("2' 3' 1' 1' 2' 3' 1' 1' 5 5 1' 1'"), "6", e("5 5 5 5 1' 1' 6 6 3 6"));
    return [
      bars("r", D, D, Fs, Bm, A, Bm, A, D, D, D, Fs, Bm, A, Bm, A, D, D, D, Fs, Bm, A, Bm, A, D, A, D, A, "D3 D3 D3*2 B2*2 G2*2 A2*2 A2*2 D3*2"),
      bars("r", rep("D4*2 D4*2 A3*2 D4*2 A3*2 D4*2 A3*2 F#3 D4", 2), "D4*2 D4*2 A3*2 D4*2 A3*2 D4*2 A3*2 F#3*2 A3*2 F#3*2 A3*2 F#3*2 A3*2 D4*2 D4*2 A3*2 E3*2 F#3*2"),
      bars("r", rep("A4*2 A4*2 F#4*2 F#4*2 E4*2 F#4*2 E4*2 A3 A4", 2), "A4*2 A4*2 F#4*2 F#4*2 E4*2 F#4*2 E4*2 A3*2 D4*2 A3*2 D4*2 A3*2 F#4*2 F#4*2 F#4*2 D4*2 A3*2 A3*2"),
      angka(bars(e("1' 1'"), line, e("5 5 2 3"), "1", e("1' 1'"), line, e("5 3 2 3"), "1 1'*.25 1'*.25 1'*.5 2'*.5 3'*.5 1'*.25 1'*.25 1'*.5 2'*.5 3'*.5 1'*.25 1'*.25 1'*.5", e("5 5 1' 1'"), "6 5*.25 5*.25 5*.5", e("5 5 1' 1' 6 6 3 6 5 3 2 3"), e("1 1 2 3 5 3 2 3 1 1 2 3 5 3 2 3"), "1 1 1' 5 6 5*.5 6*.5 1' 3*.5 6*.5 5*1.5 3*.5 2*.5 1*.5 2*.5 3*.25 2*.25 1*2"), 62)];
  })() },
  { name: "Cublak-Cublak Suweng", by: "Tembang dolanan Jawa", bpm: 144, key: 7, crisp: [1, 1, 1, 0], vow: ["", "", "", "u" + "auaueueeieeeaueuuueaeoeaeeaauueiaeiioeeooiioeeoo" + "u" + "auaueueeieeeaueuuueaeoeaeeaauueiaeiioeeooiioeeoo"], parts: (() => {
    const form = "G G D G D G E G E G D G D".split(" "); // harmony per bar, kept inside the five-note scale
    const lay = o => form.map(c => o[c]).join(" ");
    const b = lay({ G: "G2 r D3 r", D: "D3 r A2 r", E: "E3 r D3 r" });
    const t = lay({ G: rep("r*.5 B3*.5 G3*.5 B3*.5", 2), D: rep("r*.5 A3*.5 E3*.5 A3*.5", 2), E: "r*.5 B3*.5 G3*.5 B3*.5 r*.5 A3*.5 E3*.5 A3*.5" });
    const A = { G: "D4*1.5 D4*.5 B3 D4", D: "D4*1.5 D4*.5 A3 D4", E: "B3*1.5 B3*.5 A3 D4" };
    const tune = "5 5 2 3 1 r 2 3 2 5 3 2 1 r 2 3 2 5 3 2 1 r 1 5, 6, 1 2 3 1 1 1 5, 6, 1 2 3 1 5*2 5 3 2 1 2 3 5*2 5 3 2 1 2 3*3";
    return [bars("G2 r D3 r", b, "G2 r D3 r", b, "G2*4"), bars("r*4", t, "r*.5 B3*.5 G3*.5 B3*.5 B3 r", t, "B3*4"),
      bars("r*4 r*36", form.slice(9).map(c => A[c]).join(" "), "D4*3 r", lay(A), "D4*4"), angka(bars("r*3 3", tune, "3", tune.replace(/3\*3$/, "3*4")), 67)];
  })() },
  { name: "Rimba Senja", by: "Gubahan baru", bpm: 108, key: 0, crisp: [1, 1, 1, 1], vow: ["", "", "", "aoaeia"], parts: (() => {
    const b = "C3 r*.5 C3*.5 G2 A2 C3 r*.5 C3*.5 D3 G2", t = "r*.5 G3*.5 A3*.5 G3*.5 r*.5 E3*.5 G3 r*.5 G3*.5 A3*.5 C4*.5 r*.5 A3*.5 G3", a = "E4*.5 D4*.5 r*.5 E4*.5 r*.5 D4*.5 C4 E4*.5 D4*.5 r*.5 E4*.5 G4*.5 E4*.5 D4";
    const s = "G4*1.5 A4*.5 C5*2 D5 C5*.5 A4*.5 G4*2 E4*1.5 G4*.5 A4*2 G4*3 r C5*1.5 D5*.5 E5*2 D5 C5*.5 A4*.5 C5*2 A4 G4*.5 E4*.5 D4 E4 G4*3 A4";
    return [rep(b, 7) + " C3*4", "r*8 " + rep(t, 6) + " G3*4", "r*16 " + rep(a, 5) + " E4*4", "r*24 " + s + " C5*4"];
  })() },
  arrange({ name: "Anak Kambing Saya", by: "Lagu rakyat Nusa Tenggara Timur", bpm: 112, to: 67, styles: ["oom", "kron"], vow: "aaiaaaaaiaaaaaiuaaaioou",
    mel: "[1 1][1 1] 1 [. 7,]|[6, 1][7, 6,] 5, [. 5,]|[2 2][2 2] 2 [1 2]|[3 4][3 2] 1 .|[1 1][1 1] 1 [. 7,]|[6, 1][7, 6,] 5, [. 5,]|[2 2][2 2] 2 [1 2]|[3 4][3 2] 1 .|[4 4][4 4][4 6] 6|[3 3][3 3][3 5] 5|[2 2][2 2] 2 [1 2]|[3 4][3 2] 1 .|[4 4][4 4][4 6] 6|[3 3][3 3][3 5] 5|[2 2][2 2] 2 [1 2]|[3 4][3 2] 1 .",
    ch: "C|F C|Dm|G7 C|C|F C|Dm|G7 C|F|C|G|C|F|C|Dm|G7 C" }),
  arrange({ name: "Ayo Mama", by: "Lagu rakyat Maluku", bpm: 104, to: 65, styles: ["oom", "kron"], vow: "aaiaeuauieaiaaiiiai" + "ioiaiiauiaaeaaaieai" + "aoaaaaaaaaea" + "iauauaeaaaea" + "aoaaaaaaaaea" + "aoauauaiaa",
    mel: "0 0 0 [3 5]|[1' 1'] . [. 7][6 7]|[1' 5] . [. 3][5 1']|[7 4] . [. 2][4 6]|[5 3] . 0 [3 5]|[1' 1'] . [. 1'][7 1']|[2' 6] . [. 1'][7 6]|[5 6][5 4] 3 2|1 . 0 [5 4]|[3 3][. (3 3)][3 3][2 3]|[5 4] . 0 [6 5]|[4 4][. (4 4)][4 4][3 4]|[6 5] . 0 [5 4]|[3 3][. (1' 1')][1' 1'][7 1']|[2' 6] . [0 1'][7 6]|[5 6][5 4] 3 2|1 . . 0",
    ch: "-|C|C|G7|C|C|F|G|C|C|G7|G7|C|C7|F|G|C" }),
  arrange({ name: "Burung Kakatua", by: "Lagu rakyat Maluku", bpm: 160, beats: 3, to: 65, styles: ["oom"], vow: "uuaaua" + "iaieea" + "eeuaua" + "iiaiaua" + "eueueuaaa".repeat(3) + "uuaaua",
    mel: "0 0 5|5 . 3|1' . 3|2 . .|. 0 3|4 . 6|5 . 4|3 . .|. 0 5|5 . 3|1' . 3|2 . .|. 0 [7 6]|5 . 4|3 . 2|1 . .|. 0 5|3 . 5|3 . 5|6 6 6|6 . 4|2 . 4|2 . 4|5 5 5|5 0 5|3 . 5|3 . 5|6 6 6|2' . 1'|7 . 5|6 . 7|1' . .|. . 0",
    ch: "-|C|C|G|G|F|G|C|G|C|C|G|G|G7|G7|C|G|C|C|F|F|G7|G7|C|C|C|C|F|D|G|G|C|C" }),
  arrange({ name: "Cik Cik Periuk", by: "Lagu rakyat Kalimantan Barat", bpm: 92, beats: 2, to: 67, styles: ["oom", "kron"], vow: "iieioiaaauiaiaeaaeeioaaeiiuaeo",
    mel: "[5 5][3 5]|[3 (3 1)][1 1]|[2 4][3 2]|1 [5, 5,]|[1 1][1 2]|[3 3][2 5]|[3 3][2 2]|1 0|[5 5][3 5]|[3 (3 1)][1 1]|[2 4][3 2]|1 [5, 5,]|[1 1][1 2]|[3 3][2 5]|[3 3][2 2]|[1 0][5, 5,]|[1 (1 1)][1 2]|[3 3][2 5]|[3 3][2 2]|[1 0] 5,|[(5, 1) 1][1 2]|3 [2 5]|[3 3][2 2]|1 0",
    ch: "C|C|G|C|C|C|G|C|C|C|G|C|C|C|G|C|C|C|G|C|C|C|G|C" }),
  arrange({ name: "Cing Cangkeling", by: "Lagu anak Jawa Barat", bpm: 100, beats: 2, to: 65, styles: ["oom", "arp"], vow: "iaeiauieieeoaooaaaaueei",
    mel: "5 [6 1']|[1' 1'][2' 1']|[5 5][6 1']|1' .|[5 5][6 3]|[3 3][2 3]|[5 5][3 2]|1 .|5 [6 1']|[1' 1'][2' 1']|5 [6 1']|1' .|5 [6 3]|[3 3][2 3]|5 [3 2]|1 .",
    ch: "C|C|G|C|C|C|G|C|C|C|G|C|C|C|G|C" }),
  arrange({ name: "Hela Rotane", by: "Lagu rakyat Maluku", bpm: 126, beats: 2, to: 67, styles: ["oom", "kron"], vow: "eaeaoaeoaeiaaaaaeeui" + "oaoauauuuauuuauauaaue".repeat(2),
    mel: "1 1|[5, 5,][6, 7,]|1 [3 1]|5, [6, 7,]|1 1|[5 5][6 5]|3 .|1 .|6 6|[6 6][6 6]|[5 5][4# 5]|[6 5][3 1]|2 2|[5, 5,][6, 7,]|1 3|5 .|6 6|[6 6][6 6]|[5 5][4# 5]|[6 5][3 1]|2 2|[5, 5,][6, 7,]|1 3|5 .",
    ch: "C|G|C|G|C|G|C|C7|F|F|C|C|G|G|C|C7|F|F|C|C|G|G|C|C" }),
  arrange({ name: "Janger", by: "Lagu rakyat Bali", bpm: 120, to: 62, styles: ["arp", "kron"], vow: "aeaiiiaauiaiiaeiiaeeaaaauaiiaauaaaiuaaiuuiiaiiauiaaiiiiuaaeaea",
    mel: "0 3 5 6|1' [1' 2'] 1' 6|5 3 5 6|1' . . 0|0 3' 2' 1'|6 1' 6 5|3' 2' 1' 6|5 . . 0|0 1' 6 5|3 5 3 2|1 1' 6 5|3 . . 0|0 1 2 3|5 [6 6] 5 3|2 5 3 2|1 . . 0|0 3 1 2|3 5 3 1'|6 3 6 5|3 . . 0",
    ch: "C|F|C|C|Am|F|C Dm7|G|Am|Em|F G|C|Am|Em|Dm G|C|Am|C|Am|C" }),
  arrange({ name: "Ma Rencong-Rencong", by: "Lagu rakyat Sulawesi Selatan", bpm: 116, to: 65, styles: ["oom", "kron"], vow: "aeoeoauiaieaoeaiaeoa",
    mel: "0 0 0 [3 3]|5 5 3 5|6 . 5 .|5 [. 6] 1' 6|5 [3 5][6 5][1' 6]|5 . 0 [3 3]|5 5 3 5|6 . 5 [. 4]|3 . 2 .|[3 4][3 2][3 4][3 2]|1 [. 0] 6, 1|2 [2 3] 1 3|2 . 6, 1|2 [. 3] 1 3|2 [. 0] 6, 1|2 [2 3] 1 3|2 . 6, 1|[2 2][2 3] 1 3|2 . . .",
    ch: "C|C|F C|C F|C|C|C|F C|C G|C|C Am|G C|G Am|G C|G Am|G C|G Am|G C|G" }),
  arrange({ name: "Meyong-Meyong", by: "Lagu anak Bali", bpm: 92, to: 67, styles: ["arp", "kron"], vow: "eoeoaieiueeoeoaieiueiueeeeuioooeeeaeuui",
    mel: "0 0 [0 5][7 5]|7 [. 7][1' 7][5 4]|5 . [0 5][7 5]|7 [. 7][1' 7][5 4]|5 [0 5][7 5][4 3]|4 [. 4][5 7][1' 5]|7 1' 7 5|4 3 5 4|3 . . 0",
    ch: "C|Em|G|Em|G|F|Em|F G7|Em" }),
  arrange({ name: "Nina Bobo", by: "Lagu pengantar tidur Indonesia", bpm: 92, to: 67, styles: ["arp"], vow: "iaooooiiaooaaiaoooiiiau".repeat(2) + "ooaooaaiuaaaaiaoooiiiau",
    mel: "3 . 3 2|1 . 2 3|4 5 4 3|2 . . 0|5, 5, 7, 1|2 4 3 2|1 . 3 2|1 . . 0|3 . 3 2|1 . 2 3|4 5 4 3|2 . . 0|5, 5, 7, 1|2 4 3 2|1 . 3 2|1 . . 0|5 5 5 5|5 . 6 7|1' . 7 6|5 . . 0|6 6 6 6|5 1' 5 4|3 . 3 2|1 . . 0",
    ch: "C|C|Dm|Dm|G|G|C|C|C|C|Dm|Dm|G|G|C|C|C|C|F|C|F|C|G|C" }),
  arrange({ name: "O Ina Ni Keke", by: "Lagu rakyat Sulawesi Utara", bpm: 104, to: 64, styles: ["oom"], vow: "oiaieeaeiaoaeaieaueeoaeo".repeat(2) + "eaeeaeeaeooaioiaaoaeaiea".repeat(2),
    mel: "0 0 0 5|1' . 2' [. 1']|7 . 5 .|6 [. 1'] 7 [. 6]|5 . . 0|4 [. 6] 5 [. 4]|3 [. 5] 3 [. 1]|2 [. 4] 3 [. 2]|1 . 0 5|1' . 2' [. 1']|7 . 5 .|6 [. 1'] 7 [. 6]|5 . . 0|4 [. 6] 5 [. 4]|3 [. 5] 3 [. 1]|2 [. 4] 3 [. 2]|1 . . 0|" + "3 5 1' .|3 5 1' .|6 [. 1'] 7 [. 6]|5 . . 0|4 [. 6] 5 [. 4]|3 [. 5] 3 [. 1]|2 [. 4] 3 [. 2]|1 . . 0|".repeat(2).slice(0, -1),
    ch: "-" + "|C|Em|F G|C A7|Dm G|C Am|Dm G|C".repeat(2) + "|C|C|F G|C A7|Dm G|C Am|Dm G|C".repeat(2) }),
  arrange({ name: "Padhang Wulan", by: "Tembang dolanan Jawa", bpm: 88, beats: 2, to: 65, styles: ["oom", "arp"], vow: "oaaaoaaiaaauaaaeaaaiaeuaeeiaeaeeiaeoaaauuoe",
    mel: "[0 5][5 4]|[3 5][1 3]|[2 4][7, 2]|1 .|[0 5][6 7]|1' [7 1']|[2' 1'][7 6]|5 .|[0 5][6 7]|1' 1'|[0 7][6 5]|6 4|[0 1'][7 6]|[5 5][2 4]|[3 3][2 2]|1 .",
    ch: "-|C|G|C|C|F|G|C|C|F|G|F|F|C|G|C" }),
  arrange({ name: "Potong Bebek Angsa", by: "Lagu rakyat Nusa Tenggara Timur", bpm: 108, beats: 2, to: 67, styles: ["oom", "kron"], vow: "ooeeaaaaiuaioaiaaaaaeaai" + "ooeiiooeaaaaaaaaaaaaa".repeat(2),
    mel: "[5, 5,][1 1]|1 1|[7, 1][2 7,]|1 1|[5, 5,][1 2]|3 3|[2 3][4 2]|3 3|4 [6 4]|2 4|3 [5 3]|1 3|[2 3][4 2]|[7, 5,][6, 7,]|1 3|5 .|4 [6 4]|2 4|3 [5 3]|1 3|[2 3][4 2]|[7, 5,][6, 7,]|1 3|1 .",
    ch: "C|C|G|C|C|C|G|C|F|G|C|Am|Dm|G|C|C7|F|G|C|Am|Dm|G|C G|C" }),
  arrange({ name: "Sarinande", by: "Lagu rakyat Maluku", bpm: 108, to: 65, styles: ["arp"], vow: "aiaeuiaiae" + "eaaaiaauea" + "auaaauaaaaaaaiauiaa".repeat(2),
    mel: "0 5, 6, 5,|3 . . 4|2 [. 1#] 2 3|1 . . .|0 2 3 4|5 . . 6|4 [. 3] 4 5|3 . . .|0 1 1 1|6 . . 7|1' . 7 6|5 . . .|0 3 5 1'|7 . 6 5|2 . 4 5|3 . . .|0 1 1 1|6 . . 7|1' . 7 6|5 . . .|0 3 5 1'|7 . 6 5|2 . 4 3|1 . . 0",
    ch: "C|C|G|C|G7|C|Dm G7|C|C7|F|F|C|Am7|G|Dm G7|C|C7|F|F|C|Am7|G|Dm G7|C" }),
  arrange({ name: "Si Patokaan", by: "Lagu rakyat Sulawesi Utara", bpm: 116, beats: 2, to: 65, styles: ["oom", "kron"], vow: "aaaaiaoaaaeoeoooaaa" + "aaaaiaoaaaeoeoooaa" + "aoaeoaaaauaeaeouaae".repeat(2),
    mel: "[1 1][. 1]|1 [5 5]|3 [. 2]|1 [4 3]|2 [. 1]|7, [6, 7,]|1 [. 1]|1 0|[1 1][. 1]|1 [5 5]|3 [. 2]|1 [4 3]|2 [. 1]|7, [6, 7,]|1 [. 1]|1 [5 5]|6 1'|1' [7 6]|5 1'|3 [6 5]|4 [. 3]|2 [5 4]|3 4|5 [5 5]|6 1'|1' [7 6]|5 1'|1' [7 1']|2' [. 1']|7 [6 7]|1' [. 1']|1' 0",
    ch: "C|C|Am|Am|Dm|G|C|C|C|C|Am|Am|Dm|G|C|C7|F|F|C|Am|Dm|G|C|C7|F|F|C|Am|Dm|G|C|C" }),
  arrange({ name: "Soleram", by: "Lagu rakyat Riau", bpm: 88, to: 64, styles: ["arp"], vow: "oeaooeeaoeaaaaaiaaaiaaaiiuaaaaiiueaaiia" + "oeaaooeeaoeaaaaaaiaaaiaaaiiuaaaaiiueaaiia",
    mel: "0 0 0 [1 2]|3 . [4 5][4 3]|2 . 0 [3 4]|5 . [6 5][4 6]|5 . [0 5][6 7]|1' [. 7][6 5][4 5]|3 [. 2][1 5][5 5]|[6 4][. 2][7, 1][3 2]|1 . 0 [1 2]|[3 3] . [4 5][4 3]|2 . . [3 4]|[5 5] . [6 5][4 6]|5 . [0 5][6 7]|1' [. 7][6 5][4 5]|3 [. 2][1 5][5 5]|[6 4][. 2][7, 1][3 2]|1 . . 0",
    ch: "-|C|G|C F|C C7|F G|C Am7|Dm G|C G|C|G|C F|C C7|F G|C Am7|Dm G|C" }),
  arrange({ name: "Yamko Rambe Yamko", by: "Lagu rakyat Papua", bpm: 100, to: 67, styles: ["drum"], vow: "eaoaeaoaoaaoe".repeat(2) + "eioieuaoooeouaouoaeae".repeat(2) + "oeo" + "eoeiooeoeoeiooeoeoeiooeoeoeio",
    mel: "1' [. 5][5 6][3 5]|6 . [. 5][5 6]|2 . . 3|1 . . 0|1' [. 5][5 6][3 5]|6 . [. 5][5 6]|2 . . 3|1 . . 0|[1' (. 5)][5 5] 6 [5 6]|[5 6][1 2] 3 [2 3]|[2 3][1 2] 3 2|1 . . 0|[1' (. 5)][5 5] 6 [5 6]|[5 6][1 2] 3 [2 3]|[2 3][1 2] 3 2|1 . [0 5][5 5]|6 . [0 5][5 6]|2 . [0 1][1 2]|3 . [0 2][2 3]|1 . [0 5][5 5]|6 . [0 5][5 6]|2 . [0 1][1 2]|3 . [0 2][2 3]|1 . . 0",
    ch: "C|F|G|C|C|F|G|C|C F|C Am|Dm G|C|C F|C Am|Dm G|C|F G|Dm G|C G|C|F G|Dm G|C G|C" }),
  arrange({ name: "Ayang-Ayang Gung", by: "Lagu rakyat Jawa Barat", bpm: 150, to: 67, styles: ["oom"], vow: "aaaauuooaaeeaiaauuaiaaaaaaaiuuaoooooaaiuueuoeii",
    mel: "3 5 3 5|5 . . 5|3 [. 2] 3 2|2 . 0 2|4 [. 4] 4 4|3 . . 3|2 [. 1] 3 2|1 . 0 1|3 5 3 5|5 . . 5|3 [. 2] 3 2|2 . 0 2|4 [. 4] 4 4|3 . . 3|2 [. 1] 3 2|1 . 0 1|3 5 3 5|5 . . 5|3 [. 2] 3 2|2 . 0 2|4 [. 4] 4 4|3 . . 3|2 [. 1] 3 2|1 [0 3] 3 3|2 1 3 2|1 [. 3] 3 3|2 1 3 2|1 . . 0",
    ch: "C|C|C|G7|G7|C|G|C|C|C|C|G7|G7|C|G|C|C|C|C|G7|G7|C|G|C|G|C|G|C" }),
  arrange({ name: "Buka Pintu", by: "Lagu rakyat Maluku", bpm: 124, to: 65, styles: ["oom"], vow: "uaiuuaiueaauaueioooaeaaaiuaeeaaiiaeauuaiuuaiaaiooaeaauaueeeeeeaaiiaeauuaiuuaiaaiooaeaauaaue",
    mel: "0 0 0 [5 4]|3 5, 1 3|5, 1 . [3 5]|4 4 [4 3][4 3]|2 . 0 [4 3]|2 4 7, 2|5, 7, . [5 5]|5 . [. 6][5 4]|3 . 0 [5 5]|6 6 [6 5][6 5]|4 . 0 [6 6]|5 5 [5 4][5 4]|3 . 0 [4 3]|[5 2] . . [2 3]|4 4 3 2|3 . [1 3][. 5]|6# . 0 [5 5]|6 6 [6 5][6 5]|4 . 0 [6 6]|5 5 [5 4][5 4]|3 . 0 [4 3]|[5 2] . . [2 3]|4 4 [3 7,][. 2]|1 . . .",
    ch: "-|C|C|Dm|Dm|G|G|C|C|F|F|C|A7|Dm|G7|C|C7|F|F|C|A7|Dm|G7|C" }),
  arrange({ name: "Burung Tantina", by: "Lagu rakyat Maluku", bpm: 132, beats: 3, to: 65, styles: ["oom"], vow: "oaiauuaiaaiiaaaaiaaoaiauuaiaaiiaaaaiaaaiauaaieiiaaaaaaiiaaaiauaaieiiaaaaaaiiaa",
    mel: "1 1 1|3 . [1 3]|5 5 6|5 . 0|5, 7, 2|4 3 2|1 1 2|1 . 0|1 1 1|3 . [1 3]|5 5 6|5 . 0|5, 7, 2|4 3 2|1 1 2|1 . 0|6 6 4|1' . [7 6]|5 3 6|5 . 0|5, 7, 2|4 3 2|1 1 3|5 . 0|6 6 4|1' . [7 6]|5 3 6|5 . 0|5, 7, 2|4 3 2|1 1 2|1 . .",
    ch: "C|C|C|C|G|G7|C|C|C|C|C|C|G|G7|C|C|F|F|C|C|G|G7|C|C7|F|F|C|C|G|G7|C|C" }),
  arrange({ name: "Cup Mak Ilang", by: "Lagu rakyat Sumatera Selatan", bpm: 168, to: 67, styles: ["oom"], vow: "uaiaaiaaaauiaooeeaiiuuaauuaiaaiaaaauiaooeeaiiuuaauaaaiauaeaauoeaaieoaoiaaoaiaiaaiauuuaaeaa",
    mel: "3 . 3 [. 3]|3 . . [3 3]|3 5 4 3|2 . 0 [7, 1]|2 [. 2] 2 [. 2]|2 . . [5 5]|2 4 3 2|3 . . 0|3 . 3 [. 3]|3 . . [3 3]|3 5 4 3|2 . 0 [7, 1]|2 [. 2] 2 [. 2]|2 . . [5 5]|2 4 3 2|1 . . 0|0 5 5 5|5 . . .|0 3 6 5|4 [3 2] . .|0 1 2 3|4 [. 5] . [0 5]|2 3 4 5|3 . . .|0 5 5 5|5 . . .|0 3 6 5|4 [3 2] . .|0 2 2 2|4 [. 5] . [0 5]|2 4 3 2|1 . . 0",
    ch: "C|C|C|G7|G7|G7|G7|C|C|C|C|G7|G7|G7|G7|C|G7|C|C|G7|G7|G7|G7|C|G7|C|C|G7|G7|G7|G7|C" }),
  arrange({ name: "E Mambo Simbo", by: "Lagu rakyat Papua", bpm: 126, to: 67, styles: ["drum", "kron"], vow: "eaoioeeaoioaoaoeeaoioeeaoioaoaoeaoaaaaeeeaoaaeaoaaaaeeeaoaae",
    mel: "[5 5] 1' [5 6][. 5]|[. 0] 6 . 0|[5 5][. 3] 5 0|[1 1][. 1][1 3][. 0]|[5 5] 1' [5 6][. 5]|[. 0] 6 . 0|[5 5][. 3] 5 0|[1 1][. 1][1 3][. 0]|[3 3][3 3][. 5] 3|1 0 2 .|3 . [1 1][. 1]|1 1 0 0|[3 3][3 3][. 5] 3|1 0 2 .|3 . [1 1][. 1]|1 1 0 0",
    ch: "C|C|C|C|C|C|C|C|C|C G|C|C|C|C G|C|C" }),
  arrange({ name: "Gelang Sipaku Gelang", by: "Lagu rakyat Sumatera Barat", bpm: 104, to: 67, styles: ["oom", "arp"], vow: "eaiaueaeaiaaaaaiuaaiauaaiauaeaaaaaiuaaiauaaiauaeaaaa",
    mel: "0 0 0 5,|1 [. 3][5 3][. 1]|2 . 0 [6, 7,]|1 [. 7,][2 1][7, 6,]|5, . [0 1][2 3]|4 [. 4][6 5][. 4]|3 [. 3][5 4][. 3]|2 [. 2][2 6,][. 7,]|1 . [0 1][2 3]|4 [. 4][6 5][. 4]|3 [. 3][5 4][. 3]|2 [. 2][2 6,][. 7,]|1 . . .",
    ch: "-|C|G|F G|C|F G7|C Am7|Dm G|C|F G7|C Am7|Dm G|C" }),
  arrange({ name: "Goro-Gorone", by: "Lagu rakyat Maluku", bpm: 146, to: 63, styles: ["oom"], vow: "oooeeaoaoaiaooaaooaioooeoaaaiaaoiaoaiooaeaaueaoiuauiiooaaaaueioauuauueuiaiuaauaauaaeaaeaieuauaiauaeuiaauaauaiuaouauaeii",
    mel: "5 5 1' 1'|5 . . [1' 1']|7 6 5 4|3 3 [. 0][1 1]|2 2 5 4|3 3 . [1 1]|2 2 1 7,|1 1 [. 0][3 4]|5 . 1' 1'|5 5 . [1' 1']|7 6 5 4|3 3 [. 0][1 1]|2 2 5 4|3 3 . [1 1]|2 2 1 7,|1 1 [. 0][1' 7]|6 4 1 4|[6 6] . [. 1'][7 6]|5 3 1 3|5 . [0 5][6 5]|4 2 7, 2|4 . [. 6][5 4]|3 . 5 [. 3']|3' . 0 [1' 7]|6 4 1 4|6 . [. 1'][7 6]|5 3 1 3|5 . [0 5][6 5]|4 2 2 4|1' 2' 1' 7|1' . . .|. . 0 0",
    ch: "C|C|F|C|G|C|G|C|C|C|F|C|G|C|G|C|F|F|C|C|G7|G7|C|C7|F|F|C|C|G7|G7|C|C" }),
  arrange({ name: "Kadal Nongak", by: "Lagu rakyat Nusa Tenggara Barat", bpm: 120, to: 67, styles: ["oom", "kron"], vow: "aaoaeeaieaaaeaiaaueeueaeieaaaaeaeaiaaa",
    mel: "0 [0 3] 3 3|3 5 2 3|5 [0 2] 2 2|2 [. 3] 5 6|[. 5][0 3] 5 2|1 [0 3] 2 3|[6, 1][. 2] 3 3|1 [0 3] 2 3|[6, 1][. 2][3 2][. 1]|. . . 0",
    ch: "-|C|C G|G|C G|C|Am|C|Am G|C" }),
  arrange({ name: "Lenggang Kangkung", by: "Lagu rakyat Betawi, Jakarta", bpm: 116, to: 67, styles: ["oom", "kron"], vow: "eaeaaaauauieoaaeaeaaaauauieoaaaaiuueeuuuaeaiuaeaaaaiuueeuuuaeaiuaeaa",
    mel: "0 0 0 5|3 [. 5][3 5][6 5]|5 . 0 5|6 [5 6] 7 [. 6]|5 . 0 5|3 [. 5][3 5][6 5]|5 . 0 5|6 [5 6] 7 [. 6]|5 . 0 [3 2]|1 [1 5,][1 5,][1 2]|3 [3 3] 5 3|2 [1 2] 3 [. 2]|1 . 0 [3 2]|1 [1 5,][1 5,][1 2]|3 [3 3] 5 3|2 [1 2] 3 [. 2]|1 . . .",
    ch: "-|C|C|F G|C G|C|C|F G|C|Am|Em|Dm G|C|Am|Em|Dm G|C" }),
  arrange({ name: "Mande-Mande", by: "Lagu rakyat Maluku", bpm: 134, to: 65, styles: ["oom"], vow: "aeaeaoaeaeaoaaaiaaeauaaieaeaaoaaoaaoaaoiaaiauuoaaoiaaiauauoaueaeaaaaauaaooaaaeaaieaeauaa",
    mel: "0 5 5 [. 4]|3 . . [1 1]|[3 3] . . [2 1]|2 . . .|0 [3 4][3 2][1 7,]|[6, 6,] . . [5, 5,]|[1 1] . [2 1][2 3]|1 . . .|0 0 5 [. 3]|6 . 5 [. 3]|6 . 5 [. 5#]|6 . . .|0 5 1' [. 5]|[3 3] . . [1 1]|[3 3] . . [2 1]|2 . . .|0 1 1 [. 7,]|[6, 6,] . . [5, 5,]|[1 1] . [2 1][2 3]|1 . . .|0 [5 5] 5 [. 4]|[3 3] . . [1 1]|[3 3] . . [2 1]|[3 2] . . .|0 [3 4][3 2][1 7,]|[6, 6,] . . [5, 5,]|[1 1] . [2 1][2 3]|[3 1] . . .",
    ch: "C|C|C|G|G|F|C G|C|C7|F|F|F|C|C|C|G|G|F|C G|C|G|C|C|G|G|F|C G|C" }),
  arrange({ name: "Nona Manis Siapa yang Punya", by: "Lagu rakyat Maluku", bpm: 112, beats: 2, to: 67, styles: ["oom", "kron", "arp"], vow: "oaaiiaauaoaaiiaauaoaaiiaauaauaiuaa",
    mel: "1 [. 3]|[2 1][7, 1]|2 2|2 0|2 [. 4]|[3 2][1 2]|3 3|3 0|5 [. 6]|[5 3][4 5]|6 6|6 [5 4]|3 [. 1]|2 [. 7,]|1 .|. 0",
    ch: "C|C|G|G|G|G|C|C|C7|C7|F|F|C|G|C|C" }),
  arrange({ name: "Pang Lipang Dang", by: "Lagu rakyat Lampung", bpm: 128, to: 65, styles: ["oom"], vow: "aiaiaaaiaaiiaaiaiaaaiiaauauuauuaueiauuauuaaiaaieaiaaaieiaeiaieaiaaaieiaeieaaiaaaaeaaiaaaaauieui",
    mel: "3 [3 4][. 3] 2|1 . . [3 4]|5 5 6 5|3 . . 0|5 [5 5][. 4] 3|2 . . [1 2]|3 1 2 7,|1 . . 0|3 . 3 2|1 . . [3 4]|5 5 6 5|3 . . 0|5 . 4 3|2 . . [1 2]|3 1 2 7,|1 . 0 [5 5]|1' 7 6 7|1' . . [2' 1']|7 6 7 6|5 . 0 [5 5]|1' 7 6 7|1' . . [2' 1']|7 6 7 6|5 . 0 [5 5]|5 5 2 3|4 . . [4 4]|4 4 4 3|5 . 0 [3 3]|2 4 3 2|1 . . 0",
    ch: "C|C|G|C|C|G|C G|C|C|C|G|C|C|G|C G|C|C|F|G|C|C|F|G|C|C|Dm|G7|C|G7|C" }),
  arrange({ name: "Peia Tawa-Tawa", by: "Lagu rakyat Sulawesi Tenggara", bpm: 150, to: 67, styles: ["oom"], vow: "eiaaaaaeiaaaaaoaaeuueiaaaaaeiaaaaaoaaeuueuuaeeuuaaoiaoaoouoeuuaeeuuaaoiaoaoouoououooououuaooououeoaeaououooououuaooououeoau",
    mel: "0 0 0 [1 2]|[3 3][3 3] 3 [1 2]|[3 3][3 3] 3 1|2 . [4 3][. 2]|1 . 0 [1 2]|[3 3][3 3] 3 [1 2]|[3 3][3 3] 3 1|2 . [4 3][. 2]|1 . . .|. 0 0 [1 1]|4 . 4 4|3 . 0 [1 1]|4 . [4 6][5 4]|3 . 0 1|2 . [2 4][3 2]|1 . 0 [1 1]|4 . 4 4|3 . 0 [1 1]|4 . [4 6][5 4]|3 . 0 1|2 . [2 4][3 2]|1 . . .|0 0 0 [1 1]|4 . 4 4|3 . 0 [1 1]|4 . [4 6][5 4]|3 . 0 [1 1]|2 [. 2] 1 [1 2]|3 . 0 [1 1]|4 . 4 4|3 . 0 [1 1]|4 . [4 6][5 4]|3 . 0 [1 1]|2 [. 2] 3 2|1 . . .",
    ch: "-|C|C|G|C|C|C|G|C|C|F|Em|F|C|G|C|F|Em|F|C|G|C|C|F|Em|F|C|G|C|F|Em|F|C|G|C" }),
  arrange({ name: "Putri Cening Ayu", by: "Lagu rakyat Bali", bpm: 116, to: 67, styles: ["arp"], vow: "uieiaauiieeiuaeeeuaaaauueeeeaaaaaaaaaaaieeiaiiooiieuaeaiaeoouaaiiaaauaieaiieaaieaiaeiooaaaeiaeeeeaaeuuuuauaeeeeaauaeaeeii",
    mel: "0 0 0 3|5 [. 3] 2 [3 6]|5 . . [3 5]|3 [. 2] 1 5|3 . 0 [2 3]|2 [. 1][6, 2][1 6,]|5, . 0 6,|1 [. 2][3 5][3 2]|3 [. 1] 1 [. 1]|6, [. (1 1)] 2 6,|1 . 0 3|5 [. 3] 2 [3 6]|5 . . [3 5]|3 [. 2] 1 5|3 . 0 [2 3]|2 [. 1][6, 2][1 6,]|5, . 0 6,|1 [. 2][3 5][3 2]|3 [. 1] 1 [. 1]|6, [. 1] 2 6,|1 . 0 5|3 [. 2] 3 5|1 . . 5|3 [. 2] 3 5|1 . 0 3|2 [. 1] 6, 3|2 . . 1|6, [. 2] 1 6,|5, . 0 6,|1 [. 2][3 5][3 2]|3 [. 1] 1 [. 1]|6, [. 1] 2 3|1 . . .",
    ch: "-|C|Em|Am|Em|Dm|G|C|Am|F G|C G|C|Em|Am|Em|Dm|G|C|Am|F G|C G|C|F|C|Am|Dm|G|F|G|C|Am|F G|C" }),
  arrange({ name: "Rambadia", by: "Lagu rakyat Tapanuli, Sumatera Utara", bpm: 126, to: 67, styles: ["oom", "kron"], vow: "aaiaaauaaioiioioaaaooaaiaaauaaiouououaouooaaiaiaiaooaaaaauueeueoaaiaiaiaooaaaaauueeueo",
    mel: "0 0 0 [1 2]|3 3 3 5|[4 5][4 3][2 1][7, 1]|2 [. 2] 5 [. 4]|3 . 3 [1 2]|3 3 3 5|[4 5][4 3][2 1][7, 1]|2 [. 2] 1 [. 7,]|1 . [1 1][7, 1]|2 [2 2][. 2] 2|[4 5][4 3][2 1][7, 1]|2 [2 2][. 1] 7,|1 . [0 1][7, 1]|2 [2 2][. 2] 2|[4 5][4 3][2 1][7, 1]|2 [2 2][. 1] 7,|1 . 0 0",
    ch: "-|C|Dm|G|C|C|Dm|G|C|Dm|G7|Dm G|C|Dm|G7|Dm G|C" }),
  arrange({ name: "Ratu Anom", by: "Lagu rakyat Bali", bpm: 80, to: 67, styles: ["arp", "oom"], vow: "auuaoeaiaieieauuaoeaiaieieoieauiuieiaaoieauiuieiaa",
    mel: "0 0 0 [0 3]|5 [6 5][3 1][2 3]|[5 5][6 5] 3 [0 3]|5 [6 5][3 1][2 3]|[5 5][6 5] 3 [0 3]|2 [. 5][3 3][2 3]|[2 5][3 2] 1 [0 3]|2 [. 5][3 3][2 3]|[2 5][3 2] 1 .",
    ch: "-|C Am|Em Am|C Am|Em Am|Dm Em|Dm G C C|Dm Em|Dm G C C" }),
  arrange({ name: "Saputangan Babuncu Ampat", by: "Lagu rakyat Kalimantan Selatan", bpm: 116, to: 62, styles: ["oom"], vow: "auaauuaaauuaiaaiiaaiauaauuaaauuaiaaiiaaiuaaiaaaiaauaaiaiauiuaaiaaaiaauaaiaiauei",
    mel: "0 [3 4][5 6][3 4]|[5 5] 5 . .|0 [3 4][5 6][7 1']|[2' 2'] 2' . .|0 2' 3' [. 2']|[2' 1'] . . .|0 [3 4][5 6][3 4]|[5 5] 5 . .|0 [3 4][5 6][7 1']|[2' 2'] 2' . .|0 2' 3' [. 2']|[2' 1'] . . .|[0 3'][. 1'] 2' [. 7]|6 [. 5] . .|2' . 3' [. 2']|[2' 1'] . . .|[0 3'][. 1'] 2' [. 7]|6 [. 5] . .|2' . 3' [. 2']|[2' 1'] . . 0",
    ch: "C|C|C|D|G|C|C|C|C|D|G|C|C|G|Dm G|C|C|G|Dm G|C" }),
  arrange({ name: "Sirih Kuning", by: "Lagu rakyat Betawi, Jakarta", bpm: 120, to: 62, styles: ["oom"], vow: "auiaoaaeaiaaaiaaiaaoaiaaiaaoaeiiaiauiaoaaeauaaaiaaaiaoaiaaaiaoaaaieaiiiuioaaaaiioaaaiuiaoaaiuiaoaeaeoo",
    mel: "0 5 3 5|1' [. 2'] 3' .|[0 2'][2' 1'] 7 6|5 [. 5] 1' .|0 5 [6 5][4 3]|4 [. 3] 2 2|0 5 [6 5][4 3]|4 [. 3] 2 2|0 [2' 1'] 2' 3'|1' . . .|0 5 3 5|1' [. 2'] 3' .|[0 2'][2' 1'] 7 6|5 [. 5] 1' .|0 5 [6 5][4 3]|4 [. 3] 2 2|0 5 [6 5][4 3]|4 [. 3] 2 2|0 [2' 1'] 2' 3'|1' . . .|0 3' 2' 1'|6 [. 6] 1' .|0 [2' 1'] 7 6|5 [. 5] 1' .|0 5 [6 5][4 3]|4 [. 3] 2 2|0 5 [6 5][4 3]|4 [. 3] 2 2|0 [2' 1'] 2' 3'|1' . . .",
    ch: "-|C|G|C|Am7|Dm|G|Dm|G|C|G|C|G|C|Am7|Dm|G|Dm|G|C|C7|F|G|C|Am7|Dm|G|Dm|G|C" }),
  arrange({ name: "Te Kate Dipanah", by: "Tembang dolanan Jawa Tengah", bpm: 138, to: 67, styles: ["oom", "kron"], vow: "eaeiaaiaaioeaaaaauoeooiooioiaeooiooioiae",
    mel: "0 0 0 5|5 5 3 2|1 1 2 3|2 5 3 2|1 1 2 3|2 5 3 2|1 1 1 5,|6, 5, 6, 2|1 1 1 5,|6, 5, 6, 2|1 . . 0",
    ch: "-|C|C|G|C|G|C|F|C|F|C" }),
  arrange({ name: "Tumpi Wayu", by: "Lagu rakyat Kalimantan Tengah", bpm: 96, beats: 3, to: 65, styles: ["arp", "oom"], vow: "uiauaaaauaiiaauaauaaauueaauauuauaa",
    mel: "0 0 5|5 . 3|5 . 6|1' 6 5|3 [. 0] 1|1 . 1|2 . 3|5 3 2|1 [. 0] 6|6 . 6|5 . 6|1' 6 5|3 [. 0] 1|1 . 3|2 . 3|5 3 2|1 . 0",
    ch: "-|C|C|F|C|Am|Dm|G|C|F|C|F|C|Am|Dm|G|C" }),
  arrange({ name: "Wak Wak Gung", by: "Lagu anak Betawi, Jakarta", bpm: 150, to: 67, styles: ["oom"], vow: "aauaieaiauaaeaauaaoaiooauaiuiaaiiaaauueiiiaeaeaaaeaiaaeaeieiiaiuaeiuaeeeaiaaaeaueaeaiaauaeeaioaaiuueoeaaiuiiaoiaaiiaaauueiii",
    mel: "3 . 2 .|1 . 5, 5,|3 3 2 2|1 . 5, 5,|3 3 2 2|1 5, 5, 6,|3 [2 1] 2 1|1 . 5, 3|1 . . .|3 3 2 2|1 5 5 6|3 [2 1] 2 1|1 . . .|1 3 3 6|5 . 6 .|3 2 3 2|2 . . .|0 2 2 3|4 4 4 3|2 1 2 4|3 . . .|3 3 3 6|5 . 6 .|3 2 3 2|2 . . .|0 2 2 3|2 . 2 3|5 6 3 2|1 . . 0|3 . 2 .|1 . 5, 5,|3 3 2 2|1 . 5, 5,|3 3 2 2|1 5, 5, 6,|3 [2 1] 2 1|1 . . .",
    ch: "C G|C|C G|C|C G|C|C G|C|C|C G|C|C G|C|C Am|C F|C G|G|G|F|G|C|C Am|C F|C G|G|G|G|C G|C|C G|C|C G|C|C G|C|C G|C" }),
  arrange({ name: "Waktu Hujan Sore-Sore", by: "Lagu rakyat Maluku", bpm: 120, to: 65, styles: ["oom"], vow: "auuaoeoeiaaaooeaieoaoeoaeaiaaaaaiuuiaooouaaaaiiiaeaoaaaeauaaaiiaaeaeaaiaioaaaeaaioaoeaeoaieaaaaeaauaue",
    mel: "0 [1 7,][1 7,][1 2]|[3 3] . 0 [5 5]|[6 6] . [. 6][5 6]|[5 3] . 0 0|0 [5 6][5 4][3 2]|[3 1] . 0 [3 4]|[3 2] . 0 [1 7,]|[2 1] . 0 0|0 [1 7,][1 7,][1 2]|[3 3] . [0 5][5 5]|[6 6] . [. 5][. 6]|[5 3] . 0 0|0 [5 6][5 4][3 2]|[3 1] . 0 [3 4]|[3 2] . 0 [1 7,]|[2 1] . 0 0|0 0 5 [. 4]|[6 6] . 0 [6 7]|1' . [7 1'][. 7]|6 . 0 0|0 6 6 [. 6]|[5 3] . 0 [3 4]|5 [. 6] 5 3|2 . 0 0|0 0 3 [. 4]|[5 3] . 0 [1 7,]|2 . [4 3][. 2]|1 . . 0",
    ch: "C|C|F|C|C|C|G|C|C|C|F|C|C|C|G|C|C7|F|F|F|F|C|C|A#|G|C|G|C" }),
  arrange({ name: "Jambo-Jambo", by: "Lagu rakyat Aceh", bpm: 160, beats: 2, to: 65, styles: ["oom"], vow: "aoaoaaoiaiaaaaoaoooaaoiaaaaoaoaaoiaiaaaaoaoooaaoiaaaioaoueeoauaoeaaoeaeaaauioeaoeuaaeioaoueeoauaoeaaoeaeaaauioeaoeuaae",
    mel: "0 5|5 .|. 5|5 0|[0 1'][. 7]|6 5|4 3|[4 3] 2|0 3|4 .|. 3|[4 3] 2|[0 7][. 6]|5 4|3 4|5 .|0 5|5 .|. 5|5 0|[0 1'][. 7]|6 5|4 3|[4 3] 2|0 3|4 .|. 3|[4 3] 2|[0 7][. 6]|5 4|3 2|1 .|[0 5,][5, 5,]|1 [. 1]|3 6|5 [0 6]|[. 5] 3|1 [. 7,]|[1 2][. 1]|7, .|[0 5,][5, 5,]|7, [. 7,]|2 6|5 [0 6]|[. 5] 4|3 [. 1]|2 [. 1]|3 .|[0 5,][5, 5,]|1 [. 1]|3 6|5 [0 6]|[. 5] 3|1 [. 7,]|[1 2][. 1]|7, .|[0 5,][5, 5,]|7, [. 7,]|2 6|5 [0 6]|[. 5] 4|3 [. 1]|2 [. 7,]|1 .",
    ch: "C|C|C|C|C|C|C|G7|G7|G7|G7|G7|G7|G7|G7|C|C|C|C|C|C|C|C|G7|G7|G7|G7|G7|G7|G7|G7|C|C|C|C|C|C|C|C|G|G|G|G|G|G|G|G|C|C|C|C|C|C|C|C|G|G|G|G|G|G|G|G|C" }),
  arrange({ name: "Yok Miak", by: "Lagu rakyat Bangka Belitung", bpm: 140, to: 67, styles: ["oom"], vow: "oiaieieeueueaauuaaauaioooauieeaaeieeaeeaeaeieeeaaaauuuiaaeeeiaeeeuaaaeiaaaieaaieaaaae",
    mel: "6, [. 7,] 1 [7, 1]|6, [. 7,][1 7,][1 2]|3 . . 0|6 . 5 [4 3]|2 . [. 1][2 3]|4 6 [5# . 6][. 5# .]|[4 3] . . 0|4 [. 3] 2 [1 2]|7, [7, 7,] 1 2|3 [2 1] 7, 1|6, . . 0|6, [. 7,][1 2][7, 1]|6, [. 7,] 1 2|3 . . 0|6 [. 6] 5 [4 3]|2 . [. 1][2 3]|4 [4 6][5# . 6][. 5# .]|[4 3] . . 0|4 [. 3] 2 1|7, [. 7,] 1 2|3 [2 1] 7, 1|6, . . 0",
    ch: "Am|Am|C|A7|Dm|Dm|Am|F|E7|E7|Am|Am|Am|C|A7|Dm|Dm|Am|F|E7|E7|Am" }),
  arrange({ name: "Lalan Belek", by: "Lagu rakyat Bengkulu", bpm: 126, to: 65, styles: ["oom"], vow: "oaaeeoaaaaeeeaaaeeoaaeeoaaaaeeeaaaeeeaooaieaeaoaaeaueiieueiieueeeeooaeeeaoaaeeaeieeueieeueoaaeeoaaaaeeeaaaee",
    mel: "0 0 1 2|2 . . 1|2 . [0 4][. 6]|[. 6] . [. 5][6 5]|[4 2][. 2][5 2][. 1]|1 . . .|0 0 1 2|2 . . 1|2 . [0 4][. 6]|[. 6] . [. 5][6 5]|[4 2][. 2][5 2][. 1]|1 . . .|0 0 [5 5] 1'|1' . . [. 1']|1' [. 1'] 2' [. 1']|1' . 6 [. 5]|5 [. 0][3 3] 5|5 . . .|5 [. 5] 6 [. 5]|5 . . .|3 [. 1] 2 [. 1]|1 . . .|0 0 [5 5][1' 1']|1' . . [. 1']|1' . 2' [. 1']|1' . 6 [. 5]|5 [. 0][3 3] 5|5 . . .|5 [. 5] 6 [. 5]|5 . . .|3 [. 1] 2 [. 1]|1 . . .|0 0 1 2|2 . . 1|2 . [0 4][. 6]|[. 6] . [. 5][6 5]|[4 2][. 2][5 2][. 1]|1 . . .",
    ch: "C|Dm|Dm|F|G|C|C|Dm|Dm|F|G|C|G|C|C|C|C|G|G|C|G|C|G|C|C|C|C|G|G|C|G|C|C|Dm|Dm|F|G|C" }),
  arrange({ name: "Injit-Injit Semut", by: "Lagu rakyat Jambi", bpm: 110, to: 65, styles: ["oom"], vow: "aiaiuaeiaoau",
    mel: "0 0 [0 1'][1' 1']|1' [7 1'][. 7][6 5]|5 . [0 6][6 6]|6 [6 6][. 5][4 5]|5 . 0 5|2 [2 2][. 2][2 3]|4 . [0 7][7 7]|7 [7 1'][. 7][6 5]|5 . [0 1'][1' 1']|1' [7 1'][. 7][6 5]|5 . [0 6][6 6]|6 [6 6][. 5][4 5]|5 . 0 5|2 [2 2][. 2][2 3]|4 . [0 5][5 5]|5 [4 4][. 3][2 1]|1 . 0 5|3 [. 3] 3 2|1 [. 3] 3 3|2 [1 1][. 7,][1 2]|2 . 0 4|4 [. 6] 6 6|5 [. 5] 5 6|5 [4 4][. 3][4 5]|5 . 0 5|3 [. 3] 3 2|1 [. 3] 3 3|2 [1 1][. 7,][1 2]|2 . 0 4|4 [. 6] 6 6|5 [. 5] 5 6|5 [4 4][. 3][3 2]|1 . . 0",
    ch: "-|C|C|F|C|G|G7|G7|C|C|C|F|C|G|G7|G7|C G|C|C|C|G|F|G|G7|C G|C|C|C|G|F|G|G7|C" }),
  arrange({ name: "Lancang Kuning", by: "Lagu Melayu Riau dan Kepulauan Riau", bpm: 124, to: 65, styles: ["oom", "kron"], vow: "aauiaauieaaaaaaeaaaaaauaeuuauaeuueauaaaauaeuuauaeuueauaaaaauieaaaaaauieaaaaa",
    mel: "0 5 6 7|1' . [0 7][1' 2']|7 [5 6][. 5][6 7]|5 [6 5][6 5][6 7]|5 . . 0|6 [. 5] 4 [2 3]|4 [. 3][2 1][7, 1]|2 [3 4][. 5][6 7]|5 . . 0|6 [. 5] 4 [2 3]|1 [. 3][4 5][4 3]|2 [1 7,][. 1][2 3]|1 . [0 1][3 5]|4 [2 7,][. 1] 2|3 . [0 1][3 5]|4 [2 7,][. 1][2 3]|1 . 0 0",
    ch: "-|C|G|C|C|F|Dm|G|C|F|C|G|C|G7|C|G7|C" }),
  arrange({ name: "Pitik Tukung", by: "Lagu rakyat Yogyakarta", bpm: 84, beats: 2, to: 62, styles: ["oom", "kron"], vow: "auueiiiiiiiuuuaeeiiaaaaiaueoooeoeoeooiiuaeeaaeeeeeeuaeeooooaaauuuoooooooaeeuuu",
    mel: "0 [0 1']|[2' 1'][2' 3']|[1' 2'][3' 1']|[5 7][6 5]|3 [0 1']|[1' 2'][2' 3']|3' [. 5']|[2' 3'][1' 3']|2' [0 3']|[5' 1'][1' 3']|[5' 3'][5' 1']|[1' 2'][2' 3']|3' [0 1']|[2' 3'][1' 7]|5 [. 3]|[3 5][2 3]|3 [0 3]|[2 3][2 3]|[5 5][0 3]|[5 3][2 3]|3 [0 3]|[2 3][2 3]|[5 5][0 3]|[5 3][2 3]|1 .",
    ch: "-|C|C|G|C|C|Am|Dm7|G|C|C|G|C|C|Em|G|C|C|G|G|C|C|G|G|C" }),
  arrange({ name: "Gai Bintang", by: "Lagu rakyat Madura, Jawa Timur", bpm: 124, to: 65, styles: ["oom"], vow: "aiiaaeaauuaaaiaaooeaaeaaeaaaauaauaaoaoeaeeeaaeoaoeaiiaaueaauaauaaaiaaueaooeaaeaaueaaauauaaauaaueaoao",
    mel: "0 [0 5] 5 3|[1 1][2 3] 5 [6 1']|5 [0 1] 2 5|3 3 2 2|1 [0 5] 5 3|[1 1][2 3] 5 [6 1']|5 [0 1] 2 5|3 3 2 2|1 [0 1] 2 [. 3]|5 [. 1] 2 [. 3]|5 1 3 2|1 . . 0|0 3' 1' 2'|1' [. 1'] 2' 1'|0 2' 7 6|5 [. 5] 6 5|0 6 4 5|3 [. 3] 4 3|0 3 2 1|3 . . 0|0 3' 1' 2'|1' [. 1'] 2' 1'|0 2' 7 6|5 [. 5] 6 5|0 6 4 5|3 [. 3] 4 3|0 3 2 1|1 . . .",
    ch: "-|C|C G|C G|C G|C|C G|C G|C G|C G|C G|C|C|C|Dm|Em|F|C|G|C|C|C|Dm|Em|F|C|G|C" }),
  arrange({ name: "Perahu Mahakam", by: "Gubahan baru untuk Kalimantan Timur", bpm: 112, to: 65, styles: ["arp", "kron"], vow: "aeouaiueaoiauoea",
    mel: "[3 5] 6 [5 6] 5|3 . [2 3] 5|[3 2] 1 [2 3] 2|1 . . 0|[3 5] 6 [1' 6] 5|6 . [5 3] 5|[3 2] 1 [6, 1] 2|1 . . 0|1' . [6 1'] 6|5 . [3 5] 6|1' [6 5] 3 5|6 . . 0|5 . [3 5] 3|2 . [1 2] 3|5 [3 2] 1 [6, 1]|1 . . 0",
    ch: "C|Am|C G|C|C|Am|C G|C|F|C|Am|F|C|G|C Am|C" }),
  arrange({ name: "Bebilin", by: "Lagu rakyat Kalimantan Utara", bpm: 126, to: 69, styles: ["oom"], vow: "iiaiiaiiaiiaiiaiiaiiaiiaeiiauaieiiauaiuooaueiiuooaueiieeaueoiieeaueoiiieeuaiuiieeuaiuiiauaieiiauaiiauaieiiauai",
    mel: "0 0 0 [5, 6,]|5, . 1 2|3 . 0 [1 3]|2 . 1 6,|5, . 0 [5, 6,]|5, . 5 3|2 [5 3] 2 [3 2]|1 . . 0|0 0 0 [5, 6,]|5, [. 5,] 1 2|3 . 0 [1 3]|2 [. 3] 1 6,|5, . [0 6,][1 6,]|5, [. 5] 5 3|[2 5][5 3][2 1][3 2]|1 . . 0|0 0 [0 5,][5, 6,]|5, [. 5,] 1 2|3 . [0 1][1 3]|2 [. 3] 1 6,|5, . [0 6,][1 6,]|5, [. 5] 5 3|[2 5][5 3][2 1][3 2]|1 . . 0|0 0 0 [5 3]|5 3 1 [3 3]|[2 1][3 2] 1 [5 3]|5 3 1 [3 3]|[2 1][3 2] 1 .",
    ch: "-|C|Em|Dm|G|C|G|C|G|C|Em|Dm|G|C|G|C|G|C|Em|Dm|G|C|G|C|G|C|G C|C|G C" }),
  arrange({ name: "Danau Limboto", by: "Gubahan baru untuk Gorontalo", bpm: 116, to: 65, styles: ["oom", "kron"], vow: "aieoauiaoeaiouea",
    mel: "0 0 5 [6 5]|3 [. 4] 5 1'|7 [6 7] 6 5|5 . 4 [5 4]|2 [. 3] 4 6|5 [4 5] 4 3|3 . 5 [6 5]|3 [. 4] 5 1'|7 [1' 2'] 1' 6|6 . 4 [5 6]|5 [. 3] 1 3|2 [1 2] 3 2|1 . . 0",
    ch: "-|C|G|G7|Dm|G7|C|C|G F|F|C|G7|C" }),
  arrange({ name: "Posisani", by: "Lagu rakyat Sulawesi Tengah", bpm: 144, to: 67, styles: ["oom", "kron"], vow: "eaaauaoiaoeeeeooeeaoiaiaaiaoiaieaaeaiaaouauaeaaoeeeaaaaaaaioaaoeeaoiaiaaiaoiaiaoaoeaaiaiauaai",
    mel: "[0 3][. 3] 4 5|6 . 5 6|[0 4][. 3] 4 3|5 [. 5] 4 5|[0 3][. 3] 3 2|4 4 3 4|[0 2][. 3] 4 2|3 5 4 5|[0 3][. 3] 4 5|6 6 5 6|[0 4][. 3] 4 3|5 5 4 5|[0 3][. 3] 3 2|4 4 3 4|[0 5][. 5] 5 [4 3]|[2 1] . . .|[0 3][. 3][3 4][5 3]|[4 2] . . .|[0 4][. 4][4 5][6 4]|[5 3] . . .|[0 3][. 3][3 4][5 3]|[4 2] . . .|[0 5][. 5] 5 [4 3]|[2 1] . . .",
    ch: "C|F|G7|C|Am|Dm|G|C|C7|F|G7|C|Am|Dm|G|C|C|G7|G7|C|C|G7|G7|C" }),
  arrange({ name: "Tenggang-Tenggang Lopi", by: "Lagu rakyat Mandar, Sulawesi Barat", bpm: 132, to: 65, styles: ["oom"], vow: "eaeaoiooiaaaoaaaoaiaaaiaaauuaauuaaeaeaeaeaaaiaaaiaiaueaaooiaaoeaoeaiaaoaaaoaieoooaeauaaoaaaaeoeaoeaiaaoaaaoaieoooaeauaaoaaaae",
    mel: "3 3 5 5|4 [. 4][. 0][4 3]|2 2 5 4|3 [. 3][. 0][3 2]|1 1 2 3|2 [. 2][. 0][2 1]|7, 1 2 7,|1 [. 1][. 0][5 4]|3 3 5 5|4 [. 4][. 0][4 3]|2 2 5 4|3 [. 3][. 0][3 2]|1 1 2 3|2 [. 2][. 0] 2|7, 1 2 7,|1 [. 1][. 0][1' 7]|6 [6 5][. 4] 6|[. 6] . 0 [7 6]|5 [3 5][. 3] 5|[. 5] . 0 [6 5]|4 4 4 [2 3]|[. 4] . [0 7][. 7]|[. 7][. 1'] 7 6|5 [. 5][. 0][1' 7]|6 [6 5][. 4] 6|[. 6] . 0 [7 6]|5 [3 5][. 3] 5|[. 5] . 0 [6 5]|4 4 4 [2 3]|[. 4] . [0 7][. 7]|[. 7] . [5 6][. 7]|1' [. 1'] . .",
    ch: "C|F|G|C|Am|Dm|G|C|C|F|G|C|Am|Dm|G|C|F|F|C|A7|Dm|Dm|G|C|F|F|C|A7|Dm|Dm|G|C" }),
  arrange({ name: "Borero", by: "Lagu rakyat Maluku Utara", bpm: 88, beats: 2, to: 65, styles: ["oom", "arp"], vow: "oaauieaoaiuaoeoiaoeaeaiaaooaoiaaiaaoaauoauaaaiaoeooiiaiaiaieuuoaaaaiaaaeiaaooeaoiaooeooiaoeo",
    mel: "0 [3 4]|[5 5][7 6]|[5 4][3 4]|[6 5] .|[0 5][6 7]|[1' 1'][7 6]|[5 3][4 2]|3 .|0 [2 3]|[5 4][. 3]|[2 1][7, 1]|[3 2] .|0 [2 3]|[4 6][5 4]|[3 2][4 3]|[2 1] .|0 [3 3]|3 [1 2]|[3 4][5 3]|[6 5] .|0 [7 7]|[7 7][5 6]|[7 1'][2' 1']|[1' 7] .|0 [6 7]|1' [2' 1']|[7 6][5 4]|3 .|[0 1][7, 1]|[2 2][5 4]|[3 4][2 3]|1 .",
    ch: "-|C|C|Em|Em|F|G7|C|C|Dm|Dm|G|G|Dm|G7|C|C|C|C|C|G|G|G|G|G|F|G7|C|Am|Dm|G7|C" }),
  arrange({ name: "Diru Diru Nina", by: "Lagu rakyat Papua Barat", bpm: 120, to: 67, styles: ["oom"], vow: "iuiuiaooooaaaeiuiaiaoiuiuiaooooaaaeiuiaiaoaaieuiuaeieeaaaeiuiaiaoaaieuiuaeieeaaaeiuiaiao",
    mel: "[5 5][5 5] 3 2|3 . [. 2][3 2]|1 . . 0|[3 3] 3 [2 3] 2|1 . 2 2|1 . . .|. 0 0 0|[5 5][5 5] 3 2|3 . [. 2][3 2]|1 . . 0|[3 3] 3 [2 3] 2|1 . 2 2|1 . . .|. 0 0 0|[5 5] 5 [6 6] 6|[5 6] 5 3 5|6 . . .|6 . . 0|[5 5] 5 [2 3] 2|1 . 2 2|1 . . .|. 0 0 0|[5 5] 5 [6 6] 6|[5 6] 5 3 5|6 . . .|6 . . 0|[5 5] 5 [2 3] 2|1 . 2 2|1 . . .|. 0 0 0",
    ch: "C|C|C|C G|C A#|C|C|C|C|C|C G|C A#|C|C|C F|G C|Am|F|C G|C A#|C|C|C F|G C|Am|F|C G|C A#|C|C" }),
  arrange({ name: "Laut Raja Ampat", by: "Gubahan baru untuk Papua Barat Daya", bpm: 108, to: 65, styles: ["oom", "kron"], vow: "aoeaiauoeaoiaeua",
    mel: "0 5 [5 6] 5|3 . . [3 4]|5 5 [6 5] 3|2 . . 0|0 4 [4 5] 4|2 . . [2 3]|4 4 [5 4] 2|3 . . 0|0 5 [5 6] 5|1' . . [7 6]|6 6 [1' 6] 5|6 . . 0|4 . [5 6] 4|3 . [4 5] 3|2 [2 3] 4 7,|1 . . 0",
    ch: "C|C|C|G|G7|G7|G7|C|C|C7|F|F|Dm|C|G7|C" }),
  arrange({ name: "Fajar Paniai", by: "Gubahan baru untuk Papua Tengah", bpm: 104, beats: 3, to: 67, styles: ["hold", "arp", "oom"], vow: "aoaeoaiaoe",
    mel: "1 3 5|1' . 5|3 5 3|1 . .|1 3 5|1' . [5 1']|5 3 1|5, . .|1' . 5|3 . 5|1' 5 3|5 . .|3 . 1|5, . 1|3 1 5,|1 . .",
    ch: "C|C|Em|Am|C|C|C|G|C|Em|Am|G|C|C|C G G|C" }),
  arrange({ name: "Lembah Baliem", by: "Gubahan baru untuk Papua Pegunungan", bpm: 120, to: 67, styles: ["drum", "oom"], vow: "oeaoeaioeaoa",
    mel: "[5, 1] 3 [3 1] 3|5 . 3 0|[5 3] 1 [3 1] 5,|1 . . 0|[5, 1] 3 [3 5] 3|5 . 1' 0|[5 3] 1 [3 1] 5,|1 . . 0|1' . [5 1'] 5|3 . 5 0|1' . [5 3] 5|1 . . 0|[3 3] 1 [3 3] 1|5 [3 5] 1' .|[5 3] 1 [3 1] 5,|1 . . 0",
    ch: "C|C|C C C G|C|C|C|C C C G|C|C|Em|C|Am|C|C|C C C G|C" }),
  arrange({ name: "Angin Wasur", by: "Gubahan baru untuk Papua Selatan", bpm: 116, to: 67, styles: ["drum", "kron"], vow: "eaoeaiaeoaeia",
    mel: "1 1 [3 1] 3|5 . 3 0|1 1 [3 1] 2|1 . . 0|1 1 [3 1] 3|5 . 6 5|3 [3 2] 1 2|1 . . 0|5 5 [6 5] 3|5 . 3 0|5 5 [3 2] 3|2 . . 0|1 [1 2] 3 5|3 . [2 1] 6,|1 [1 2] 3 2|1 . . 0",
    ch: "C|C|C G|C|C|C|C G|C|C|C|C|G|C|Am|C G|C" }),
  arrange({ name: "Ombak Anyer", by: "Gubahan baru untuk Banten", bpm: 104, to: 65, styles: ["arp", "oom"], vow: "aeuaoeaiuaoe",
    mel: "5 . [4 3] 4|5 . . 0|7 . [5 4] 5|3 . . 0|5 . [4 3] 1|7, . 1 .|3 [4 3] 1 7,|1 . . 0|1' . [7 5] 7|1' . . 0|7 [1' 7] 5 4|5 . . 0|4 . [3 4] 5|3 . [1 7,] 1|3 [4 3] 1 7,|1 . . 0",
    ch: "C|C|Em|C|C|G5 C|C G5|C|C|C|Em|C|F5|C|C G5|C" })
];
const JACQUES = oct => bars(rep("F4 G4 A4 F4", 2), rep("A4 Bb4 C5*2", 2), rep("C5*.5 D5*.5 C5*.5 Bb4*.5 A4 F4", 2), rep("F4 C4 F4*2", 2)).replace(/([A-G]b?)(\d)/g, (_, n, d) => n + (+d + oct));
const round = (tune, lag, len, times) => [3, 2, 1, 0].map((n, i) => (n ? `r*${n * lag} ` : "") + rep(tune(i < 2 ? -1 : 0), times) + (n < 3 ? ` r*${(3 - n) * lag}` : ""));
const ROW = oct => angka(bars("1*1.5 1*1.5 1 2*.5 3*1.5 3 2*.5 3 4*.5 5*3", rep("1'*.5", 3), rep("5*.5", 3), rep("3*.5", 3), rep("1*.5", 3), "5 4*.5 3 2*.5 1*3"), 62 + oct * 12);
// Pachelbel's ground with its first three variations passed from voice to voice, eight beats apart
const KANON = (() => {
  const g = "D3*2 A2*2 B2*2 F#2*2 G2*2 D3*2 G2*2 A2*2", v1 = "3' 2' 1' 7 6 5 6 7", v2 = "1' 7 6 5 4 3 4 2", v3 = "1 3 5 4 3 1 3 2 1 6, 1 5 4 6 5 4";
  const half = s => s.split(" ").map(n => n + "*2").join(" "), voice = (tonic, rest, third) => (rest ? `r*${rest} ` : "") + angka([half(v1), half(v2), v3, v3].slice(0, third).join(" "), tonic);
  return [rep(g, 5) + " D3*4", voice(50, 32, 3) + " F#3*4", voice(62, 16, 4) + " D4*4", voice(62, 0, 4) + " " + angka(half(v1), 62) + " D5*4"];
})();
const DUNIA = [
  { name: "Ode an die Freude", by: "Ludwig van Beethoven, Simfoni No. 9, 1824", bpm: 116, key: 7, vow: ["", "", "", "aeoaieoa"], parts: (() => {
    const A = { s: "B4 B4 C5 D5 D5 C5 B4 A4 G4 G4 A4 B4", a: "G4 G4 G4 G4 G4 G4 G4 F#4 D4 E4 F#4 G4", t: "D4 D4 E4 D4 D4 E4 D4 D4 B3 B3 A3 D4", b: "G3 G3 C3 B2 B2 C3 D3 D3 G2 E3 D3 G3" };
    const x = { s: "B4*1.5 A4*.5 A4*2", a: "G4*1.5 F#4*.5 F#4*2", t: "D4*1.5 D4*.5 D4*2", b: "D3*1.5 D3*.5 D3*2" };
    const y = { s: "A4*1.5 G4*.5 G4*2", a: "F#4*1.5 D4*.5 D4*2", t: "C4*1.5 B3*.5 B3*2", b: "D3*1.5 G2*.5 G2*2" };
    const B = { s: "A4 A4 B4 G4 A4 B4*.5 C5*.5 B4 G4 A4 B4*.5 C5*.5 B4 A4 G4 A4 D4*2", a: "F#4 F#4 G4 D4 F#4 F#4 G4 D4 F#4 F#4 G4 F#4 E4 E4 A3*2", t: "D4 D4 D4 B3 D4 D4 D4 B3 D4 D4 D4 B3 B3 C#4 F#3*2", b: "D3 D3 G2 B2 D3 D3 G2 G2 D3 D3 B2 D#3 E3 A2 D3*2" };
    return "btas".split("").map(k => bars(A[k], x[k], A[k], y[k], B[k], A[k], y[k]));
  })() },
  { name: "Frère Jacques", by: "Lagu anak Prancis", bpm: 122, key: 5, vow: ["", "", "", ""],
    parts: ["r*24 " + rep(JACQUES(-1), 2), "r*16 " + rep(JACQUES(-1), 2), "r*8 " + rep(JACQUES(0), 2), rep(JACQUES(0), 2)] },
  { name: "Stille Nacht", by: "Franz Xaver Gruber, 1818", bpm: 104, key: 0, vow: ["", "", "", "aaauuuieea"], parts: (() => {
    const c = { s: "G4*1.5 A4*.5 G4 E4*3", a: "E4*1.5 F4*.5 E4 C4*3", t: "C4*3 G3*3", b: "C3*3 C3*3" };
    const g = { s: "D5*2 D5 B4*3 C5*2 C5 G4*3", a: "F4*2 F4 F4*3 G4*2 G4 E4*3", t: "B3*2 B3 D4*3 E4*2 E4 C4*3", b: "G3*2 G3 G2*3 C3*2 C3 C3*3" };
    const f = { s: "A4*2 A4 C5*1.5 B4*.5 A4", a: "F4*2 F4 A4*1.5 G4*.5 F4", t: "C4*2 C4 C4*3", b: "F3*2 F3 F3*3" };
    const z = { s: "D5*2 D5 F5*1.5 D5*.5 B4 C5*3 E5*3 C5 G4 E4 G4*1.5 F4*.5 D4 C4*6", a: "F4*2 F4 F4*3 E4*3 G4*3 G4 E4 C4 B3*3 G3*6", t: "B3*2 B3 D4*3 C4*3 C4*3 E4 C4 G3 F3*3 E3*6", b: "G3*2 G3 G2*3 C3*3 C3*3 G2*3 G2*3 C3*6" };
    return "btas".split("").map(k => bars(c[k], c[k], g[k], f[k], c[k], f[k], c[k], z[k]));
  })() },
  { name: "Amazing Grace", by: "Lagu rakyat Amerika", bpm: 84, key: 7, vow: ["", "", "", "aeieaoeieou"], parts: [
    "G2 G2*3 G3*2 F3 E3*2 C3 G2*3 G2*3 E3*2 A2 D3*3 D3*2 B2 G2*3 G2*3 C3*3 G2*3 E3*3 D3*2 D3 G2*5",
    "G3 B3*3 B3*3 C4*2 G3 G3*3 B3*3 E4*2 C#4 A3*3 C4*2 D4 B3*3 B3*3 C4*2 G3 G3*3 B3*3 B3*2 C4 C4*3 B3*2",
    "B3 D4*3 D4*3 E4*2 C4 B3*3 D4*3 G4*2 G4 F#4*3 F#4*2 G4 G4*3 G4*2 F4 E4*2 C4 B3*3 E4*3 G4*2 F#4 E4*3 D4*2",
    "D4 G4*2 B4*.5 G4*.5 B4*2 A4 G4*2 E4 D4*2 D4 G4*2 B4*.5 G4*.5 B4*2 A4 D5*5 B4 D5*2 B4*.5 G4*.5 B4*2 A4 G4*2 E4 D4*2 D4 G4*2 B4*.5 G4*.5 B4*2 A4 G4*5"] },
  { name: "Auld Lang Syne", by: "Lagu rakyat Skotlandia", bpm: 104, key: 5, vow: ["", "", "", "oaaieaoei"], parts: [
    bars("F2", "F3*2 F3 F3 C3*2 C3 C3 F3*2 F3 A2 Bb2*3 Bb2 F3*2 F3 F3 C3*2 C3 C3 Bb2*2 C3 C3 F2*3", "Bb2", "F3*2 F3 F3 C3*2 C3 Bb2 F3*2 F3 A2 Bb2*3 Bb2 F3*2 F3 F3 C3*2 C3 C3 Bb2*2 C3 C3 F2*4"),
    bars("F3", "A3*2 A3 C4 Bb3*2 Bb3 C4 A3*2 C4 Eb4 D4*3 D4 C4*2 C4 A3 Bb3*2 Bb3 C4 Bb3*1.5 F3*.5 G3 E3 C3*3", "Bb3", "C4*2 C4 A3 Bb3*2 Bb3 Bb3 C4*2 C4 Eb4 D4*3 D4 C4*2 C4 A3 Bb3*2 Bb3 C4 Bb3*1.5 F3*.5 G3 E3 C3*4"),
    bars("A3", "C4*2 C4 F4 E4*2 E4 E4 C4*2 F4 F4 F4*3 F4 F4*2 F4 C4 E4*2 E4 E4 D4*1.5 Bb3*.5 Bb3 Bb3 A3*3", "F4", "F4*2 F4 C4 E4*2 E4 F4 F4*2 F4 F4 F4*3 F4 F4*2 F4 C4 E4*2 E4 E4 D4*1.5 Bb3*.5 Bb3 Bb3 A3*4"),
    bars("C4", "F4*1.5 F4*.5 F4 A4 G4*1.5 F4*.5 G4 A4 F4*1.5 F4*.5 A4 C5 D5*3 D5 C5*1.5 A4*.5 A4 F4 G4*1.5 F4*.5 G4 A4 F4*1.5 D4*.5 D4 C4 F4*3", "D5", "C5*1.5 A4*.5 A4 F4 G4*1.5 F4*.5 G4 D5 C5*1.5 A4*.5 A4 C5 D5*3 D5 C5*1.5 A4*.5 A4 F4 G4*1.5 F4*.5 G4 A4 F4*1.5 D4*.5 D4 C4 F4*4")] },
  arrange({ name: "Twinkle, Twinkle, Little Star", by: "Melodi rakyat Prancis", bpm: 104, to: 65, styles: ["hold", "arp"], vow: "auieauaeioaeieoaieauaeio",
    mel: "1 1 5 5|6 6 5 .|4 4 3 3|2 2 1 .|5 5 4 4|3 3 2 .|5 5 4 4|3 3 2 .|1 1 5 5|6 6 5 .|4 4 3 3|2 2 1 .",
    ch: "C|F C|F C|G C|C F|C G|C F|C G|C|F C|F C|G C" }),
  arrange({ name: "Greensleeves", by: "Lagu rakyat Inggris", bpm: 138, beats: 3, to: 70, styles: ["oom"], vow: "aaioueaieoaieuoaio",
    mel: "0 0 6,|1 . 2|3 [. 4#] 3|2 . 7,|5, [. 6,] 7,|1 . 6,|6, [. 5,#] 6,|7, . 5,#|3, . 6,|1 . 2|3 [. 4#] 3|2 . 7,|5, [. 6,] 7,|1 [. 7,] 6,|5,# [. 4,#] 5,#|6, . .|6, . 0|5 . .|5 [. 4#] 3|2 . 7,|5, [. 6,] 7,|1 . 6,|6, [. 5,#] 6,|7, . 5,#|3, . .|5 . .|5 [. 4#] 3|2 . 7,|5, [. 6,] 7,|1 [. 7,] 6,|5,# [. 4,#] 5,#|6, . .|. . 0",
    ch: "-|Am|Am|G|G|Am|Am|E|E|Am|Am|G|G|Am|E|Am|Am|C|C|G|G|Am|Am|E|E|C|C|G|G|Am|E|Am|Am" }),
  arrange({ name: "Jingle Bells", by: "James Lord Pierpont, 1857", bpm: 152, to: 67, styles: ["oom"], vow: "aioeaaeioeaaaouea" + "aioeaaeioeaaaooaeia" + "ieeieeieaieooaiiiiaeooeeie" + "ieeieeieaieooaiiiiaeooeei",
    mel: "5, 3 2 1|5, . . [5, 5,]|5, 3 2 1|6, . . 0|6, 4 3 2|7, . . 0|5 5 4 2|3 . . 0|5, 3 2 1|5, . . 0|5, 3 2 1|6, . . 6,|6, 4 3 2|5 5 5 5|6 5 4 2|1 . 5 .|3 3 3 .|3 3 3 .|3 5 1 [. 2]|3 . . .|4 4 4 [. 4]|4 3 3 [3 3]|3 2 2 3|2 . 5 .|3 3 3 .|3 3 3 .|3 5 1 [. 2]|3 . . .|4 4 4 [. 4]|4 3 3 [3 3]|5 5 4 2|1 . . .",
    ch: "C|C|C|F|F|G|G|C|C|C|C|F|F|G|G|C G|C|C|C|C|F|C|D|G|C|C|C|C|F|C|G|C" }),
  arrange({ name: "Il carnevale di Venezia", by: "Melodi rakyat Italia", bpm: 156, beats: 3, to: 65, styles: ["oom", "oom"], vow: "oiaaua" + "uaoiaa" + "aaiauaa" + "uaoiaa",
    mel: "0 0 5|5 . 3|1' . 3|2 . .|0 0 3|4 . 6|5 . 4|3 . .|0 0 5|5 . 3|1' . 3|2 . .|0 0 1'|7 . 5|6 . 7|1' . .",
    ch: "-|C|C|G|G|G7|G7|C|C|C|C|Dm|Dm|G|G7|C" }),
  arrange({ name: "Korobeiniki", by: "Lagu rakyat Rusia", bpm: 132, to: 69, styles: ["hold", "oom", "kron"], vow: "oiauaieaoaieoaueiaoe",
    mel: "3 [7, 1] 2 [1 7,]|6, [6, 1] 3 [2 1]|7, [. 1] 2 3|1 6, 6, 0|2 [. 4] 6 [5 4]|3 [. 1] 3 [2 1]|7, [7, 1] 2 3|1 6, 6, 0",
    ch: "E|Am|E|Am|Dm|C|E|Am" }),
  arrange({ name: "Wiegenlied", by: "Johannes Brahms, 1868", bpm: 88, beats: 3, to: 65, styles: ["arp"], vow: "ueaeuaioeeaieeeeuieeooeuieoiieiueea",
    mel: "0 0 [3 3]|5 [. 3] 3|5 . [3 5]|1' 7 [. 6]|6 5 [2 3]|4 2 [2 3]|4 . [2 4]|[7 6] 5 7|1' . [1 1]|1' . [6 4]|5 . [3 1]|4 5 6|5 . [1 1]|1' . [6 4]|5 . [3 1]|4 3 [. 2]|1 . .",
    ch: "-|C|C|C|C|G|G|G7|C|F|C|G7|C|F|C|G|C" }),
  arrange({ name: "Mo Li Hua", by: "Lagu rakyat Tiongkok", bpm: 88, to: 65, styles: ["arp"], vow: "aoueiaeoiaeiuaoia",
    mel: "3 [3 5][6 1'][1' 6]|5 [5 6] 5 .|3 [3 5][6 1'][1' 6]|5 [5 6] 5 .|5 5 5 [3 5]|6 6 5 .|3 [2 3] 5 [3 2]|1 [1 2] 1 .|[3 2][1 3] 2 [. 3]|5 [6 1'] 5 .|2 [3 5][2 3][1 6,]|5, . 6, 1|2 [. 3][1 2][1 6,]|5, . . .",
    ch: "C Am|C|C Am|C|C|F C|C|C|Am G|C|G Am|C Am|G Am|C" }),
  arrange({ name: "My Bonnie Lies over the Ocean", by: "Lagu rakyat Skotlandia", bpm: 160, beats: 3, to: 72, styles: ["oom"], vow: "aoieoeeoea" + "aoieoeeea" + "aoieoeeoea" + "oiaaoieoi" + "iaiaoiaaoieoii" + "iaiaoiaaoieoi",
    mel: "0 0 5,|3 2 1|2 1 6,|5, 3, .|. . 5,|3 2 1|1 7, 1|2 . .|. . 5,|3 2 1|2 1 6,|5, 3, .|. . 5,|6, 2 1|7, 6, 7,|1 . .|. . 0|5, . .|1 . .|6, . .|2 . 1|7, 7, 7,|7, 6, 7,|1 . 2|3 . .|5, . .|1 . .|6, . .|2 . 1|7, 7, 7,|7, 6, 7,|1 . .|. . 0",
    ch: "-|C|F|C|C|C|D|G|G|C|F|C|C|F|G|C|C|C|C|F|F|G|G|C|C|C|C|F|F|G|G|C|C" }),
  arrange({ name: "O Tannenbaum", by: "Lagu rakyat Jerman", bpm: 96, beats: 3, to: 67, styles: ["hold", "arp"], vow: "oaeauoaeauieuiaiee" + "uuiuuoeaiauieeie" + "oaeauoaeauieuiaiee",
    mel: "0 0 [0 5,]|[1 (. 1)] 1 [. 2]|[3 (. 3)] 3 [. 3]|[2 3] 4 7,|2 1 [0 5]|[5 3] 6 [. 5]|[5 4] 4 [. 4]|[4 2] 5 [. 4]|[4 3] 3 [0 5,]|[1 (. 1)] 1 [. 2]|[3 (. 3)] 3 [. 3]|[2 3] 4 7,|2 1 .",
    ch: "-|C|C|G|G C C|C F C|G|G|C|C|C|G|G C C" }),
  arrange({ name: "Sakura Sakura", by: "Lagu rakyat Jepang", bpm: 84, to: 65, styles: ["hold", "arp"], vow: "aua" + "aua" + "aoioao" + "iaauiaiaauieou",
    mel: "6 6 7 .|6 6 7 .|6 7 1' 7|6 [7 6] 4 .|3 1 3 4|3 [3 1] 7, .|6 7 1' 7|6 [7 6] 4 .|3 1 3 4|3 [3 1] 7, .|6 6 7 .|6 6 7 .|3 4 [7 6] 4|3 . . .",
    ch: "A5 E5|A5 E5|A5|F|Am|Am E5|A5|F|Am|Am E5|A5 E5|A5 E5|A5 F|E5" }),
  arrange({ name: "Happy Birthday to You", by: "Mildred J. Hill, Good Morning to All, 1893", bpm: 112, beats: 3, to: 67, styles: ["oom", "arp"], vow: "aieuuaieuuaieaiaieuu",
    mel: "0 0 [5, (. 5,)]|6, 5, 1|7, . [5, (. 5,)]|6, 5, 2|1 . [5, (. 5,)]|5 3 1|7, 6, [4 (. 4)]|3 1 2|1 . .",
    ch: "-|C|G|G|C|C|F|C C G|C" }),
  arrange({ name: "When the Saints Go Marching In", by: "Lagu gospel Amerika", bpm: 168, to: 67, styles: ["oom", "kron"], vow: "oeeieeieeioaiioaiaoueiaueeieoaii",
    mel: "0 1 3 4|5 . . .|0 1 3 4|5 . . .|0 1 3 4|5 . 3 .|1 . 3 .|2 . . .|0 3 3 2|1 . . 1|3 . 5 5|5 4 . .|0 0 3 4|5 . 3 .|1 . 2 .|1 . . .",
    ch: "C|C|C|C|C|C|C|G|G|C|C7|F|F|C|G|C" }),
  { name: "Kanon in D", by: "Johann Pachelbel, akhir 1600-an", bpm: 126, key: 2, vow: ["", "", "", ""], parts: KANON },
  { name: "Row, Row, Row Your Boat", by: "Lagu anak Amerika", bpm: 112, key: 2, vow: Array(4).fill("oooueeoeieeiieiieiieiiiuae"), parts: round(ROW, 6, 12, 2) },
  arrange({ name: "Ach, du lieber Augustin", by: "Lagu rakyat Austria", bpm: 168, beats: 3, to: 67, styles: ["oom", "oom"], vow: "aueueuiauieaei",
    mel: "5 [. 6][5 4]|3 1 1|2 5, 5,|3 1 1|5 [. 6][5 4]|3 1 1|2 5, 5,|1 . .|2 5, 5,|3 1 1|2 5, 5,|3 1 1|5 [. 6][5 4]|3 1 1|2 5, 5,|1 . .",
    ch: "C|C|G|C|C|C|G|C|G|C|G|C|C|C|G|C" }),
  arrange({ name: "Au clair de la lune", by: "Lagu rakyat Prancis", bpm: 116, to: 67, styles: ["hold", "oom"], vow: "oeeaueoaieoeaaueeaueuieeao",
    mel: "1 1 1 2|3 . 2 .|1 3 2 2|1 . . .|1 1 1 2|3 . 2 .|1 3 2 2|1 . . .|2 2 2 2|6, . 6, .|2 1 7, 6,|5, . . .|1 1 1 2|3 . 2 .|1 3 2 2|1 . . .",
    ch: "C|C G|C G|C|C|C G|C G|C|G|D|G D|G|C|C G|C G|C" }),
  arrange({ name: "Aura Lee", by: "George R. Poulton, 1861", bpm: 88, to: 67, styles: ["hold"], vow: "aeaieieauaieaoaoeieau",
    mel: "5, 1 7, 1|2 6, 2 .|1 7, 6, 7,|1 . . .|5, 1 7, 1|2 6, 2 .|1 7, 6, 7,|1 . . .|3 3 3 .|3 3 3 .|3 2 1 2|3 . . .|3 3 4 3|2 6, 2 .|1 7, 6, 7,|1 . . .",
    ch: "C|D|G|C|C|D|G|C|C|Am|C|C|C|D|G|C" }),
  arrange({ name: "Shchedryk", by: "Mykola Leontovych, 1916", bpm: 168, beats: 3, to: 62, styles: ["oom"], vow: "",
    mel: Array(16).fill("1' [7 1'] 6").concat(Array(8).fill("3' [2' 3'] 1'"), Array(8).fill("1' [7 1'] 6"), "6 . .").join("|"),
    ch: "Am|Am|Am|Am|Am|Am7|F|Dm|Am|Am7|F|Dm|Am|Am7|F|Dm|C|C|Am|Am|F|F|C|C|Am|Am7|F|Dm|Am|Am7|F|Dm|Am" }),
  arrange({ name: "Oh My Darling, Clementine", by: "Percy Montrose, 1884", bpm: 132, beats: 3, to: 67, styles: ["oom", "oom"], vow: "iaeiaaoeaaiooaaieoeieieeaieeie",
    mel: "0 0 [1 (. 1)]|1 5, [3 (. 3)]|3 1 [1 (. 3)]|5 5 [4 (. 3)]|2 . [2 (. 3)]|4 4 [3 (. 2)]|3 1 [1 (. 3)]|2 5, [7, (. 2)]|1 . .",
    ch: "-|C|C|C|G|G|C|G|C" }),
  arrange({ name: "Swan Lake", by: "Pyotr Ilyich Tchaikovsky, 1876", bpm: 92, to: 72, styles: ["arp", "hold"], vow: "",
    mel: "3 . [6, 7,][1 2]|3 [. 1] 3 [. 1]|3 [. 6,][1 6,][4, 1]|6, . . 0|3 . [6, 7,][1 2]|3 [. 1] 3 [. 1]|3 [. 6,][1 6,][4, 1]|6, . . .",
    ch: "Am|Am|Am F|Am|Am|Am|Am F|Am" }),
  arrange({ name: "What Shall We Do with the Drunken Sailor", by: "Lagu pelaut Irlandia", bpm: 208, to: 65, styles: ["oom", "drum"], vow: "aaieuiaueaioaaieuiaueaioaaieuiaueaioeiieooieiauieieiauieieiauieieiieoi",
    mel: "6 [6 6] 6 [6 6]|6 2 4 6|5 [5 5] 5 [5 5]|5 1 3 5|6 [6 6] 6 [6 6]|6 7 1' 2'|1' 6 5 3|2 . 2 .|6 . 6 [. 6]|6 2 4 6|5 . 5 [. 5]|5 1 3 5|6 . 6 [. 6]|6 7 1' 2'|1' 6 5 3|2 . 2 .",
    ch: "Dm|Dm|C|C|Dm|Dm|C|Dm|Dm|Dm|C|C|Dm|Dm|C|Dm" }),
  arrange({ name: "Für Elise", by: "Ludwig van Beethoven, 1810", bpm: 144, beats: 3, to: 60, styles: ["hold"], vow: "",
    mel: ["0 0 [3' 2'#]", "6 . [3' 2'#]", "6 [0 7][1' 2']|3' [. 5][4' 3']|2' [. 4][3' 2']|1' [. 3][2' 1']|7 . [3' 2'#]"].map(x => x + "|[3' 2'#][3' 7][2' 1']|6 [0 1][3 6]|7 [0 3][5# 7]|1' [0 3][3' 2'#]|[3' 2'#][3' 7][2' 1']|6 [0 1][3 6]|7 [0 3][1' 7]").join("|") + "|6 . .",
    ch: ["E", "Am", "Am|C|G|Am|E"].map(x => x + "|E|Am|E|Am|E|Am|E").join("|") + "|Am" }),
  arrange({ name: "Hänschen klein", by: "Lagu anak Jerman", bpm: 138, to: 67, styles: ["oom", "kron"], vow: "eeiiaaieieeieeia",
    mel: "5 3 3 .|4 2 2 .|1 2 3 4|5 5 5 .|5 3 3 .|4 2 2 .|1 3 5 5|1 . . .|2 2 2 2|2 3 4 .|3 3 3 3|3 4 5 .|5 3 3 .|4 2 2 .|1 3 5 5|1 . . .",
    ch: "C|G|C|C|C|G|C G|C|G|G|C|C|C|G|C G|C" }),
  arrange({ name: "Home on the Range", by: "Lagu rakyat Amerika", bpm: 144, beats: 3, to: 67, styles: ["oom"], vow: "oieaoeeuaooeeieaaeoeaeoieaieoeiiaaueauieiaoueaoooeaeeeiaeaeoeaeoeioieaieoeiiaaueauieiaoueao",
    mel: "0 0 5,|5, 1 2|3 . [1 7,]|6, 4 4|4 . [4 4]|5 1 1|1 7, 1|2 . .|. . 5,|5, 1 2|3 . [1 7,]|6, 4 4|4 . [4 4]|3 2 1|7, 1 2|1 . .|. . 0|5 . .|4 3 2|3 . .|. . [5, 5,]|1 1 1|1 7, 1|2 . .|. . 5,|5, 1 2|3 . [1 7,]|6, 4 4|4 . [4 4]|3 2 1|7, 1 2|1 . .|. . 0",
    ch: "-|C|C|F|F|C|D|G|G|C|C|F|F|C|G|C|C|C|G|C|C|C|D|G|G|C|C|F|F|C|G|C|C" }),
  arrange({ name: "Jesus bleibet meine Freude", by: "Johann Sebastian Bach, 1723", bpm: 190, beats: 3, to: 65, styles: ["hold", "oom"], vow: "aoaeoaaoeaoi",
    mel: "0 1 2|3 5 4|4 6 5|5 1' 7|1' 5 3|1 2 3|4 5 6|5 4 3|2 3 1|7, 1 2|5, 7, 2|4 3 2|3 1 2|3 5 4|4 6 5|5 1' 7|1' 5 3|1 2 3|2 5 4|3 2 1|5, 1 7,|1 . .",
    ch: "C|C|F|C|Am|Am|F|C|Dm|G|G|G7|C|C|F|C|Am|Am|G|Am|G|C" }),
  arrange({ name: "Joy to the World", by: "Lowell Mason, 1839", bpm: 160, to: 65, styles: ["hold", "oom"], vow: "ooueoeouieeieeeiaeeeeiaaaeieaaueaeiaaeauieaeiaaeauieaeeaaeauieai",
    mel: "1' . 7 [. 6]|5 . . 4|3 . 2 .|1 . . 5|6 . . 6|7 . . 7|1' . . 1'|1' 7 6 5|5 [. 4] 3 1'|1' 7 6 5|5 [. 4] 3 3|3 3 3 [3 4]|5 . . [4 3]|2 2 2 [2 3]|4 . . [3 2]|1 1' . 6|5 [. 4] 3 4|3 . 2 .|1 . . .",
    ch: "C G|C|C G|C|F|G|C|C|C|C|C|C|C|G|G|C F|C F|C G|C" }),
  arrange({ name: "Largo", by: "Antonín Dvořák, Simfoni Z nového světa, 1893", bpm: 80, to: 65, styles: ["hold"], vow: "",
    mel: "3 [. 5] 5 .|3 [. 2] 1 .|2 [. 3] 5 [. 3]|2 . . .|3 [. 5] 5 .|3 [. 2] 1 .|2 [. 3] 2 [. 1]|1 . . .|6 [. 1'] 1' .|7 [. 5] 6 .|6 [. 1'] 7 [. 5]|6 . . .|6 [. 1'] 1' .|7 [. 5] 6 .|6 [. 1'] 7 [. 5]|6 . . .|3 [. 5] 5 .|3 [. 2] 1 .|2 [. 3] 2 [. 1]|1 . . .",
    ch: "C|C|G|G|C|C|G|C|Am|Em Am|Am Em|Am|Am|Em Am|Am Em|Am|C|C|G|C" }),
  arrange({ name: "London Bridge Is Falling Down", by: "Lagu anak Inggris", bpm: 138, to: 67, styles: ["oom", "kron", "arp"], vow: "oeiioaoaiaoaioaoeiioaoaieaei",
    mel: "5 [. 6] 5 4|3 4 5 .|2 3 4 .|3 4 5 .|5 [. 6] 5 4|3 4 5 .|2 . 5 .|3 1 . .",
    ch: "C|C|G|C|C|C|G|C" }),
  arrange({ name: "Treulich geführt", by: "Richard Wagner, Lohengrin, 1850", bpm: 84, to: 65, styles: ["hold", "oom"], vow: "ioeiaoeaeieoaoe",
    mel: "5, [1 (. 1)] 1 .|5, [2 (. 7,)] 1 .|5, [1 (. 4)] 4 [3 (. 2)]|1 [7, (. 1)] 2 .|5, [1 (. 1)] 1 .|5, [2 (. 7,)] 1 .|5, [1 (. 3)] 5 [3 (. 1)]|6, [2 (. 3)] 1 .",
    ch: "C|G C|C F|G|C|G C|C|Dm C" }),
  arrange({ name: "Menuett in G", by: "Christian Petzold, sekitar 1725", bpm: 132, beats: 3, to: 65, styles: ["oom", "arp"], vow: "",
    mel: "5 [1 2][3 4]|5 1 1|6 [4 5][6 7]|1' 1 1|4 [5 4][3 2]|3 [4 3][2 1]|7, [1 2][3 1]|2 . .|5 [1 2][3 4]|5 1 1|6 [4 5][6 7]|1' 1 1|4 [5 4][3 2]|3 [4 3][2 1]|2 [3 2][1 7,]|1 . .",
    ch: "C|C|F|C|G|C|G|G|C|C|F|C|G|C|G|C" }),
  arrange({ name: "La primavera", by: "Antonio Vivaldi, Le quattro stagioni, 1725", bpm: 152, to: 67, styles: ["oom"], vow: "",
    mel: "0 0 0 1" + "|3 3 3 [2 1]|5 . . [5 4]|3 3 3 [2 1]|5 . . [5 4]|3 [4 5] 4 3|2 . . 1".repeat(2) + "|5 [4 3] 4 5|6 5 . 1|5 [4 3] 4 5|6 5 . 1|6 5 4 3|2 . 1 1|5 [4 3] 4 5|6 5 . 1|5 [4 3] 4 5|6 5 . 1|6 5 4 3|2 . 1 .",
    ch: "-" + "|C|C|C|C|C G|G".repeat(2) + "|C|F C|C|F C|F C|G C".repeat(2) }),
  arrange({ name: "Old MacDonald Had a Farm", by: "Lagu anak Amerika", bpm: 152, to: 67, styles: ["oom", "kron"], vow: "oaoaaaieieoaoiaeeaaoeieieoiaaeeaaueiauaueeieaeieeaueeeoaoaaaieieo",
    mel: "1 1 1 5,|6, 6, 5, .|3 3 2 2|1 . . 5,|1 1 1 5,|6, 6, 5, .|3 3 2 2|1 . . [5, 5,]|1 1 1 [5, 5,]|1 1 1 .|[1 1] 1 [1 1] 1|[1 1][1 1] 1 1|1 1 1 5,|6, 6, 5, .|3 3 2 2|1 . . .",
    ch: "C|F C|C G|C|C|F C|C G|C|C|C|C|C|C|F C|C G|C" }),
  arrange({ name: "Morgenstemning", by: "Edvard Grieg, Peer Gynt, 1875", bpm: 144, beats: 3, to: 65, styles: ["hold", "arp", "oom"], vow: "",
    mel: "5 3 2|1 2 3|5 3 2|1 [2 3][2 3]|5 3 5|6 3 6|5 3 2|1 . .",
    ch: "C|C|C|C|C|Am|C|C" }),
  arrange({ name: "I Dovregubbens hall", by: "Edvard Grieg, Peer Gynt, 1875", bpm: 132, to: 66, styles: ["oom", "kron", "oom"], vow: "",
    mel: "[6, 7,][1 2][3 1] 3|[2# 7,] 2# [2 6,#] 2|[6, 7,][1 2][3 1][3 6]|[5 3][1 3] 5 .|[6, 7,][1 2][3 1] 3|[2# 7,] 2# [2 6,#] 2|[6, 7,][1 2][3 1][3 6]|6 3 6, .",
    ch: "Am|B A#|Am|C|Am|B A#|Am|Am" }),
  arrange({ name: "Skip to My Lou", by: "Lagu rakyat Amerika", bpm: 144, to: 67, styles: ["oom", "kron", "arp"], vow: "uuuuoaiuuuuoaiuuuuoaiiuuaiai",
    mel: "3 . 1 .|[3 3] 3 5 .|2 . 7, .|[2 2] 2 4 .|3 . 1 .|[3 3] 3 5 .|2 [3 4] 3 2|1 . 1 .",
    ch: "C|C|G|G|C|C|G|C" }),
  arrange({ name: "Sur le pont d'Avignon", by: "Lagu rakyat Prancis", bpm: 132, to: 67, styles: ["oom", "arp", "kron"], vow: "ueoaioooieoiaeueoaioooieuaeo",
    mel: "1 1 1 .|2 2 2 .|3 4 5 1|7, 1 2 5,|1 1 1 .|2 2 2 .|3 4 5 1|2 7, 1 .",
    ch: "C|G|C|G|C|G|C|G C" }),
  arrange({ name: "This Old Man", by: "Lagu anak Inggris", bpm: 138, to: 67, styles: ["oom", "kron"], vow: "ioaieaieaiaoaaiaiaaieaoaioaaeoio",
    mel: "5 3 5 .|5 3 5 .|6 5 4 3|2 3 4 [3 4]|5 1 [1 1] 1|[1 2][3 4] 5 .|5 2 2 4|3 2 1 .",
    ch: "C|C|F C|G|C|C|G|G C" }),
  arrange({ name: "Yankee Doodle", by: "Lagu rakyat Amerika", bpm: 200, to: 72, styles: ["oom", "kron"], vow: "aeuueouauaioaouaeeiiaaaoiaaoiaeuueeiuaeuueaiaieuiaeaiieieaeaeiai",
    mel: "1 1 2 3|1 3 2 5,|1 1 2 3|1 . 7, .|1 1 2 3|4 3 2 1|7, 5, 6, 7,|1 . 1 .|6, [. 7,] 6, 5,|6, 7, 1 .|5, [. 6,] 5, 4,|3, . 5, .|6, [. 7,] 6, 5,|6, 7, 1 6,|5, 1 7, 2|1 . 1 .",
    ch: "C|C G|C|C G|C|F|G|C|F|F C|C|C|F|F|C G|C" }),
  arrange({ name: "Mary Had a Little Lamb", by: "Lagu anak Amerika", bpm: 120, to: 67, styles: ["oom", "kron"], vow: "aeaiaeiaeoeaiaeiaaeaeaa",
    mel: "3 2 1 2|3 3 3 .|2 2 2 .|3 5 5 .|3 2 1 2|3 3 3 3|2 2 3 2|1 . . .",
    ch: "C|C|G|C|C|C|G|C" }),
  arrange({ name: "Hot Cross Buns", by: "Lagu anak Inggris", bpm: 108, to: 67, styles: ["oom", "kron", "arp"], vow: "oouoouaeaeaeaeoau",
    mel: "3 2 1 .|3 2 1 .|[1 1][1 1] [2 2][2 2]|3 2 1 .",
    ch: "C|C|C G|C" }),
  arrange({ name: "Pop Goes the Weasel", by: "Lagu anak Inggris", bpm: 104, beats: 2, to: 67, styles: ["oom", "kron", "oom"], vow: "oaouaeeiuaoeeaeeaeoaouaiuoeaee",
    mel: "[1 . 1][2 . 2]|[3 5 3] [1 . 5,]|[1 . 1][2 . 2]|3 [1 . 5,]|[1 . 1][2 . 2]|[3 5 3] [1 . 0]|6 [2 . 4]|3 1",
    ch: "C|C|G7|C|C|C|F G7|C" }),
  arrange({ name: "Oh! Susanna", by: "Stephen Foster, 1848", bpm: 100, beats: 2, to: 65, styles: ["oom", "kron"], vow: "aoooaaaaieaaooieiouaaooouaioeaaaoiei",
    mel: "0 [1 2]|[3 5][5 . . 6]|[5 3][1 . . 2]|[3 3][2 1]|2 [1 2]|[3 5][5 . . 6]|[5 3][1 . . 2]|[3 3][2 2]|1 0|4 .|[4 6] 6|[5 5][3 1]|2 [1 2]|[3 5][5 . . 6]|[5 3][1 . . 2]|[3 3][2 2]|1 0",
    ch: "C|C|C|C|G|C|C|C G|C|F|F|C|G|C|C|C G|C" }),
  arrange({ name: "Camptown Races", by: "Stephen Foster, 1850", bpm: 116, to: 65, styles: ["oom", "kron"], vow: "eaoaieioouaouaeaoaeaaaiouaauaioaaoeaaeieoeoaea",
    mel: "[5 5][3 5][6 5] 3|[3 2] . [3 2] .|[5 5][3 5][6 5] 3|2 [3 2] 1 .|[1 1][3 5] 1' .|[6 6][1' 6] 5 .|[5 5][3 5][6 5] 3|2 [3 2] 1 .",
    ch: "C|C G|C|G C|C|F C|C|G C" }),
  arrange({ name: "Michael, Row the Boat Ashore", by: "Lagu spiritual Amerika", bpm: 100, to: 65, styles: ["kron", "oom"], vow: "aeoeoaoaeuaaiaeoeoaoaeuaa",
    mel: "1 3 5 .|3 5 6 5|. . 3 5|6 . . .|5 . . .|3 5 . 3|4 3 2 .|. . 1 2|3 . . 2|1 . . .",
    ch: "C|C|C|F|C|C|G|G|C G|C" }),
  arrange({ name: "Three Blind Mice", by: "Lagu kanon Inggris", bpm: 100, beats: 2, to: 67, styles: ["oom", "kron"], vow: "iaiiaiioeuoeuaeaaeaeaeaiuouoeaaiaiieuaieiaaiaiei",
    mel: "3 2|1 .|3 2|1 .|5 [4 . 4]|3 .|5 [4 . 4]|3 [0 0 5]|[1' 1' 7][6 7 1']|[5 . 5][0 0 5]|[1' 1' 7][6 7 1']|[5 . 5][0 0 5]|[1' 1' 7][6 7 1']|[5 . 5][5 . 4]|3 2|1 .",
    ch: "C|C|C|C|C G|C|C G|C|C G|C|C G|C|C G|C G|C G|C" }),
  arrange({ name: "Alouette", by: "Lagu rakyat Kanada", bpm: 120, to: 65, styles: ["oom", "kron", "oom"], vow: "aueeeieaueeaueeeeuea",
    mel: "1 [2 3] 3 .|[2 1][2 3] 1 5,|1 [2 3] 3 .|[2 1][2 3] 1 .",
    ch: "C|G C|C|G C" }),
  arrange({ name: "Alle meine Entchen", by: "Lagu anak Jerman", bpm: 112, to: 67, styles: ["oom", "kron"], vow: "aeaieeeieauaeeeaeeaeeuieoeeeeoeeeiee",
    mel: "1 2 3 4|5 . 5 .|6 6 6 6|5 . . .|6 6 6 6|5 . . .|4 4 4 4|3 . 3 .|2 2 2 2|1 . . .",
    ch: "C|C|F|C|F|C|G|C|G|C" }),
  arrange({ name: "Fuchs, du hast die Gans gestohlen", by: "Lagu anak Jerman", bpm: 120, to: 65, styles: ["oom", "kron"], vow: "uuaieaeoeiieieeiieieoiiieeoeeieeeeoiieeoeeieee",
    mel: "1 2 3 4|5 5 5 5|6 4 1' 6|5 . . .|6 4 1' 6|5 . . .|5 4 4 4|4 3 3 3|3 2 3 2|1 3 5 .|5 4 4 4|4 3 3 3|3 2 3 2|1 . . .",
    ch: "C|C|F|C|F|C|G7|G7 C|C G|C|G7|G7 C|C G|C" }),
  arrange({ name: "Kuckuck, Kuckuck", by: "Lagu anak Jerman", bpm: 132, beats: 3, to: 67, styles: ["oom", "oom"], vow: "uuuuuaueaaeuieaeuieuiuiiieua",
    mel: "5 3 .|5 3 .|2 1 2|1 . .|2 2 3|4 . 2|3 3 4|5 . 3|5 3 .|5 3 .|4 3 2|1 . .",
    ch: "C|C|G|C|G|G|C|C|C|C|G|C" }),
  arrange({ name: "Nos Galan", by: "Lagu Natal Wales", bpm: 120, to: 67, styles: ["oom", "kron"], vow: "eeaiaoooaaaaaaaaa",
    mel: "5 [. 4] 3 2|1 2 3 1|[2 3][4 2] 3 [. 2]|1 7, 1 .|5 [. 4] 3 2|1 2 3 1|[2 3][4 2] 3 [. 2]|1 7, 1 .|2 [. 3] 4 2|3 [. 4] 5 2|[3 4] 5 [6 7] 1'|7 6 5 .|5 [. 4] 3 2|1 2 3 1|[6 6][6 6] 5 [. 4]|3 2 1 .",
    ch: "C|C|G C|C G C C|C|C|G C|C G C C|G7|C G|C C G C|G|C|C|F F C G7|C G C C" }),
  arrange({ name: "We Wish You a Merry Christmas", by: "Lagu Natal Inggris", bpm: 144, beats: 3, to: 67, styles: ["oom", "oom"], vow: "eiuaeiiaeiuaeiiaeiuaeiiaaaaieuioiiueiuaouaiaaiiaaaaaieia",
    mel: "0 0 5,|1 [1 2][1 7,]|6, 6, 6,|2 [2 3][2 1]|7, 5, 5,|3 [3 4][3 2]|1 6, [5, 5,]|6, 2 7,|1 . 5,|1 1 1|7, . 7,|1 7, 6,|5, . 2|3 2 1|5 5, [5, 5,]|6, 2 7,|1 . .",
    ch: "C|C|F|D|G|E7|Am|F G|C|C|G|Am|G|C|C|F G|C" }),
  arrange({ name: "Good King Wenceslas", by: "Melodi Piae Cantiones, 1582", bpm: 120, to: 67, styles: ["oom", "kron"], vow: "uiieeaouoeeaoeeeoeeaaooeaeaeaeoeaooaeoeaaaeeaueaeaeieeaeuiaieueeuee",
    mel: "1 1 1 2|1 1 5, .|6, 5, 6, 7,|1 . 1 .|1 1 1 2|1 1 5, .|6, 5, 6, 7,|1 . 1 .|5 4 3 2|3 2 1 .|6, 5, 6, 7,|1 . 1 .|5, 5, 6, 7,|1 1 2 .|5 4 3 2|1 . 4 .|1 . . .",
    ch: "C|C G|Am G|C|C|C G|Am G|C|C G|C G C|Am G|C|C G|C G|C G|C F|C" }),
  arrange({ name: "Les Anges dans nos campagnes", by: "Lagu Natal Prancis", bpm: 112, to: 67, styles: ["oom", "hold"], vow: "aeeeaeoaieiioeeaieeeaeoaieiioeeaioooooooooooooooiaieeieo",
    mel: "3 3 3 5|5 [. 4] 3 .|3 2 3 5|3 [. 2] 1 .|3 3 3 5|5 [. 4] 3 .|3 2 3 5|3 [. 2] 1 .|5 . [6 5][4 3]|4 . [5 4][3 2]|3 . [4 3][2 1]|2 . . 5,|1 2 3 4|3 . 2 .|1 . . .|5 . [6 5][4 3]|4 . [5 4][3 2]|3 . [4 3][2 1]|2 . . 5,|1 2 3 4|3 . 2 .|1 . . .",
    ch: "C|G C|C|G C|C|G C|C|G C|C Am|F Dm|C G|G|C F|C G|C|C Am|F Dm|C G|G|C F|C G|C" }),
  arrange({ name: "Eine kleine Nachtmusik", by: "Wolfgang Amadeus Mozart, 1787", bpm: 132, to: 67, styles: ["kron", "oom", "kron"], vow: "",
    mel: "1 [0 5,] 1 [0 5,]|[1 5,][1 3] 5 .|4 [0 2] 4 [0 2]|[4 2][7, 2] 5, .|1 [0 5,] 1 [0 5,]|[1 5,][1 3] 5 .|4 [0 2] 4 [0 2]|[4 2][7, 2] 5, .|1 [0 5,] 1 [0 5,]|1 . . 0",
    ch: "C|C|G7|G|C|C|G7|G|C|C" }),
  arrange({ name: "Rondo alla Turca", by: "Wolfgang Amadeus Mozart, 1783", bpm: 112, beats: 2, to: 64, styles: ["oom", "kron", "oom"], vow: "",
    mel: "0 [7, 6, 5,# 6,]|[1 0][2 1 7, 1]|[3 0][4 3 2# 3]|[7 6 5# 6][7 6 5# 6]|1' [6 7]|[1' 7][6 5#]|[6 3][4 2]|1 [7, . . 6,]|6, 0",
    ch: "Am|Am|Am|E|Am|Am E|Am Dm|Am E|Am" }),
  arrange({ name: "An der schönen blauen Donau", by: "Johann Strauss II, 1867", bpm: 168, beats: 3, to: 62, styles: ["oom"], vow: "",
    mel: "1 1 3|5 . .|5' 0 5'|3' 0 3'|1 1 3|5 . .|5' 0 5'|4' 0 4'|7, 7, 2|6 . .|6 0 6|4' 0 4'|7, 7, 2|6 . .|6 0 6|3' 0 3'|1 1 3|5 . .|1' 0 1'|5 0 5|1 1 3|5 . .|1' 0 1'|6 0 6|2 2 4|6 . .|[5 4] 3 2|1 . .",
    ch: "C|C|C|C|C|C|C|G7|G7|G7|G7|G7|G7|G7|G7|C|C|C|C|C|C|C|C|F|Dm|Dm|G7|C" }),
  arrange({ name: "Galop infernal", by: "Jacques Offenbach, Orphée aux enfers, 1858", bpm: 152, beats: 2, to: 67, styles: ["kron", "drum", "kron"], vow: "",
    mel: "1 1|[2 4][3 2]|5 5|[5 6][3 4]|2 2|[2 4][3 2]|[1 1'][7 6]|[5 4][3 2]|1 0",
    ch: "C|G7|C|C F|G7|G7|C G7|C G7|C" }),
  arrange({ name: "Surprise Symphony", by: "Joseph Haydn, 1791", bpm: 92, beats: 2, to: 67, styles: ["hold", "kron", "oom"], vow: "",
    mel: "[1 1][3 3]|[5 5] 3|[4 4][2 2]|[7, 7,] 5,|[1 1][3 3]|[5 5] 3|[4 4][2 2]|[7, 7,] 5,|1 .",
    ch: "C|C|G7|G7|C|C|G7|G7|C" }),
  arrange({ name: "Sinfonie Nr. 40", by: "Wolfgang Amadeus Mozart, 1788", bpm: 200, to: 65, styles: ["kron", "oom", "kron"], vow: "",
    mel: "0 0 0 [4 3]|3 [4 3] 3 [4 3]|3 1' . [1' 7]|6 [6 5] 4 [4 3]|2 2 . [3 2]|2 [3 2] 2 [3 2]|2 7 . [7 6]|5# [5# 4] 3 [3 2]|1 1 0 [1 7,]|6, . . 0",
    ch: "Am|Am|Am|Dm|E7|E7|E7|E7|C E7|Am" }),
  arrange({ name: "La Cucaracha", by: "Lagu rakyat Meksiko", bpm: 160, to: 65, styles: ["oom", "drum"], vow: "auaaaauaaaaaoueeaiaoeieaoeieaaiuaaeuaa",
    mel: "0 0 [0 5,] [5, 5,]|1 . 3 .|0 0 [0 5,] [5, 5,]|1 . 3 .|0 [1 1] [7, 7,] [6, 6,]|5, . . .|0 0 [0 5,] [5, 5,]|7, . 2 .|0 0 [0 5,] [5, 5,]|7, . 2 .|0 [5 6] [5 4] [3 2]|1 . . .",
    ch: "C|C|C|C|G7|G7|G7|G7|G7|G7|G7|C" }),
  arrange({ name: "Daisy Bell", by: "Harry Dacre, 1892", bpm: 144, beats: 3, to: 65, styles: ["oom"], vow: "eiieieeeaeuuaaaaaaiaaaaaeoeuoeoeeaaiieaiaaaiaeaieuuuuoeoeeaaoaiieiuo",
    mel: "5 . .|3 . .|1 . .|5, . .|6, 7, 1|6, . 1|5, . .|. . .|2 . .|5 . .|3 . .|1 . .|6, 7, 1|2 . 3|2 . .|. . .|3 4 3|2 5 .|3 2 1|. . .|2 3 .|1 6, .|1 6, 5,|. . .|5, 1 .|3 2 .|5, 1 .|3 2 3|4 5 3|1 2 .|5, 1 .|. . .",
    ch: "C|C|C|C|F|C|G7|G7|G7|G7|C|C|D7|G7|G7|G7|C|G7|C|C|G7|F|F C|G7|C|G7|C|C|F C|G7|C|C" }),
  arrange({ name: "Old Hundredth", by: "Louis Bourgeois, 1551", bpm: 92, to: 67, styles: ["hold", "kron"], vow: "eoooiaeoeiiaaeiaeeaeeaaoeeoaieiooaeaeoeoioo",
    mel: "1 . 1 7,|6, 5, 1 2|3 . . .|3 . 3 3|2 1 4 3|2 . . .|1 . 2 3|2 1 6, 7,|1 . . .|5 . 3 1|2 4 3 2|1 . . .",
    ch: "C C C G|Am C Am G|C|C|G Am F C|G|C C G C|G Am F G|C|C|G F C G|C" }),
  arrange({ name: "Go Tell Aunt Rhody", by: "Lagu rakyat Amerika", bpm: 108, to: 67, styles: ["oom", "kron", "arp"], vow: "oeaoioeaoioeaoieoeouie",
    mel: "3 . 3 2|1 . 1 .|2 2 3 2|1 . . .|5 . 5 4|3 . 3 .|2 1 2 3|1 . . .",
    ch: "C|C|G|C|C|C|G|C" }),
  arrange({ name: "O wie wohl ist mir am Abend", by: "Lagu kanon Jerman", bpm: 108, beats: 3, to: 67, styles: ["hold", "oom", "kron"], vow: "oaoeieeieeeaeeiiioooo",
    mel: "1 . 1|2 . 2|3 4 5|3 . .|5 . 5|6 . 6|5 4 3|1 . .|1 . 5,|1 . .|1 . 5,|1 . .",
    ch: "C|G|C|C|C|F|C|C|C|C|C|C" }),
  arrange({ name: "Old Folks at Home", by: "Stephen Foster, 1851", bpm: 84, to: 65, styles: ["hold", "oom"], vow: "aaoaoeaieaaaeeaeaoeeaieoeoea",
    mel: "3 [. 2] 1 [3 2]|1 1' 6 1'|5 . 3 1|2 . . .|3 [. 2] 1 [3 2]|1 1' 6 1'|5 . 3 1|2 2 1 .",
    ch: "C|F|C|G|C|F|C|G C" }),
  arrange({ name: "Itsy Bitsy Spider", by: "Lagu anak Amerika", bpm: 112, to: 67, styles: ["oom", "kron"], vow: "eiiiiaeaiuaeaoaeaeaeaeaioaeieuaeaeaeaeaiiiiaeauaeoaeai",
    mel: "0 0 0 5,|1 1 1 2|3 . 3 .|3 2 1 2|3 1 . .|3 . 3 4|5 . . .|5 4 3 4|5 3 . .|1 . 1 2|3 . . .|3 2 1 2|3 1 . [5, 5,]|1 1 1 2|3 . 3 .|3 2 1 2|3 1 . .",
    ch: "C|C|C|C G|C|C|G|G7 C|C|C|C|C G|C|C|C|C G|C" }),
  arrange({ name: "On Top of Old Smoky", by: "Lagu rakyat Amerika", bpm: 132, beats: 3, to: 65, styles: ["oom", "oom"], vow: "oooooiaoeiooaiooeoooio",
    mel: "1 1 3|5 . .|1' . .|6 . .|. . 6|4 5 6|5 . .|. . .|1 1 3|5 . .|5 . .|2 . .|. . 3|4 3 2|1 . .|. . .",
    ch: "C|C|C|F|F|F|C|C|C|C|G|G|G|G7|C|C" }),
  arrange({ name: "The Farmer in the Dell", by: "Lagu anak Inggris", bpm: 104, beats: 2, to: 67, styles: ["oom", "kron", "oom"], vow: "eaeieeeaeieeaoeeioeaeie",
    mel: "0 [0 0 5,]|[1 . 1][1 . 1]|1 [0 0 2]|[3 . 3][3 . 3]|3 .|5 5|[6 . 5][3 . 1]|[2 . 3][3 . 2]|[2 . .] 1",
    ch: "C|C|C G|C|C|C|F C|G C|G C" }),
  arrange({ name: "Jesus Loves Me", by: "William B. Bradbury, 1862", bpm: 104, to: 65, styles: ["hold", "oom"], vow: "eueoeiioeiieeeoiioeeooeoeueoeeueoeeueoeeieeo",
    mel: "5 3 3 2|3 5 5 .|6 6 1' 6|6 5 5 .|5 3 3 2|3 5 5 .|6 6 5 1|3 2 1 .|5 . 3 5|6 1' . .|5 . 3 1|3 2 . .|5 . 3 5|6 1' . 6|5 1 3 2|1 . . .",
    ch: "C|C|F|C|C|C|F C|G C|C|F|C|G|C|F|C G|C" })
];
const POP = [
  arrange({ name: "After the Ball", by: "Charles K. Harris, 1892", bpm: 132, beats: 3, to: 68, styles: ["oom", "hold"], vow: "aeeaioeaeoeaeeeooaeaieeeaeiaoaoeaiaeeeoaaeaieeiaieaaoeeeaoaaeieaeaaaeeoa",
    mel: "3 5 [. 3]|1 . 6,|1 . .|5, . .|3 5 [. 3]|1 . 6,|7, . .|. . .|4 6 [. 4]|3 . 2|1# . .|2 . .|2 3 [. 2]|7, . 5,|5 . .|. . .|3 5 [. 3]|1 . 6,|1 . .|5, . .|6, 1# 3|6 . 5|4# . .|. . .|5 2 2|2 3 4|3 . .|5, . .|6, . .|7, . 5,|1 . .|. . .",
    ch: "C|F|C|C|C|F|G7|G7|Dm|Dm|A7|Dm|G7|G7|C|C|C|F|C|C|A7|A7|D|D|G7|G7|C|C|D7|G7|C|C" }),
  arrange({ name: "The Sidewalks of New York", by: "Charles B. Lawlor, 1894", bpm: 144, beats: 3, to: 69, styles: ["oom", "kron"], vow: "iaeaoaoeaouoaiaioaoeiioaoeoaeiioaa",
    mel: "5 . .|3 . .|2 . .|1 . .|2 . 1|6, . 7,|1 . .|. 0 1|1 . 1|2 1 6,|5, 1 .|4 . 3|3 2 .|2 . 6,|2 . .|. 0 0|3 . 5|2 . 3|1 3 .|. . .|1 . 1|2 1 6,|1 . .|. 0 0|1 . 1|2 1 6,|5, 1 .|4 . 3|3 2 .|6, . 7,|1 . .|. 0 0",
    ch: "C|C|G|C|F|F|C|C|F|F|C|A7|D7|D7|G7|G7|C|G7|C|C|F|F|C|C|F|D7|C|A7|D7|G7|C|C" }),
  arrange({ name: "The Band Played On", by: "Charles B. Ward, 1895", bpm: 144, beats: 3, to: 68, styles: ["oom", "kron"], vow: "aeoueieaoeaeaaeoeiaoieaoaeooaoeaioaeaeiaeoaeoa",
    mel: "1 3 1|7, 3 7,|6, 1 [. 6,]|5, . [6, 1]|7, . .|4 . .|4 . .|. 0 6|7, 2 7,|6, 5, 6,|7, 2 7,|6, 5, 6,|5, . .|3 . .|3 . .|. 0 [5, 5,]|1 1 1|7, 7, 7,|6,# 6,# 6,#|6, 6, [. 6,]|6, 6, 6,|6, 2 3|4 . .|. 0 6|6, 5,# 6,|1 7, [. 6,]|5, 6, 7,|1 . [2 3]|6, . .|7, . .|1 . .|. . 0",
    ch: "C|C|C|C|G7|G7|G7|G7|G7|G7|G7|G7|C|C|C|C|C|G|C7|F|F|F|Dm|Dm|F|D7|C|Am|D7|G7|C|C" }),
  arrange({ name: "Ciribiribin", by: "Alberto Pestalozza, 1898", bpm: 132, beats: 3, to: 65, styles: ["oom", "kron"], vow: "iiiiiiiaioaeoiaieioaeoaieaiaoiiiiiiaeoaeiaoiaeaiaoi",
    mel: "0 5 3|2 . 1|7, . 1|[6, 7,] 5, .|. 1 2|3 . 5|6 . 1'|7 . .|0 7 2'|6 . 1'|7 . 6|[7 6] 2 .|0 2 3|4 . 5|6 . 7|5 . .|0 5 3|2 . 1|7, . 1|[6, 7,] 5, .|. 5 6|6# . 6|6# . 6|6 . .|0 2 3|4 . 3|2 . 6|[5 3] 1 .|0 1 2|3 5 3|2 . 5|1 . .",
    ch: "-|C|C|C|C|C|C|G7|G7|G7|G7|G7|G7|G7|G7|C|C|C|C|C|C|A7|A7|Dm|Dm|G7|G7|C|Fm|C|G7|C" }),
  arrange({ name: "Torna a Surriento", by: "Ernesto De Curtis, 1902", bpm: 116, beats: 3, to: 63, styles: ["hold", "oom"], vow: "iaeeaeeoeaoeaaeeaieoaeooaeaeaaeoiaeaeeeoaeaeaoeiaeaeaooeoaeeoaaueaaeeeoaaiieeoao",
    mel: "[1 2] [2# 4] [5 2#]|5 5 .|[4 5] [5# 4] [5# 4]|1' 1' .|[1' 2'] [2'# 2'] [1' 2']|5 5 .|[4 5] [4 2#] [2 2#]|1 . 0|[1' 7] [5 6] [7 5]|6 6 .|[7 6] [5 6] [7 5]|6 6 .|[3 4] [5 3] [2 1]|4 4 .|[5 6] [7 6] [5 7]|3 . 0|[1' 7] [5 6] [7 5]|6 6 .|[2' 1'] [7 1'] [2' 7]|1' 1' .|[1' 2'] [2'# 2'] [1' 2']|5 5 .|[4 5] [4 2#] [2 2#]|1 . 0|[1' 2'] 7 [. 6]|1' . .|[0 7] [1' 2'] [7 6]|5 5 .|4 5# 1'|2'# [. 2'] 1'|[. 2'] 7 [. 1']|1' . 0",
    ch: "Cm|Cm|Fm|Cm|G#|Cm|G7|Cm|C|Dm|G7|C|C|Dm|G7|C|C|Dm|G7|G#|Fm|Cm|G7|Cm|C|Dm|G7|C|Fm|Cm|G7|C" }),
  arrange({ name: "In the Good Old Summer Time", by: "George Evans, 1902", bpm: 144, beats: 3, to: 60, styles: ["oom", "kron"], vow: "ieooeiieoeiaioeiaaeiieaieaieooaoeaieiaieaaieooeaeiaeaeaeiaeooe",
    mel: "0 0 [5 6]|5 3 .|5 . 1'|3' . .|. 2' 1'|1' 2' .|1' . 6|5 . .|. 0 0|3 . 5|1' . 2'|3' . 2'|1' . .|2' . 3'|2' . 3'|2' . .|. 0 5|3 . 5|1' . 2'|3' . 2'|1' . 1'|1' . 2'|1' 6 1'|5 . .|. 0 5|3 . 5|1' 2' .|3' . 2'|1' . 5|6 1' .|1' . 2'|1' . .|. 0 0",
    ch: "-|C|C|C|C|F|F|C|G7|C|C|C|C|D7|D7|G|G7|C|C|C|C|F|F|C|G7|C|C|E7|Am|D7|G7|C|C" }),
  arrange({ name: "El Choclo", by: "Ángel Villoldo, 1903", bpm: 104, beats: 2, to: 69, styles: ["drum", "drum"], vow: "",
    mel: "0 [0 3, 3, 4,]|[4, 3, 3, 6,] [6, 1 1 4]|[4 3] [0 3 3 6]|[6 3 3 1] [1 2 2 1]|[1 7,] [0 3, 3, 4,]|[4, 3, 3, 5,#] [5,# 7, 7, 4]|[4 3] [0 3 2# 3]|[7 5# 5# 3] [3 2 2 1]|[7, 6,] [0 3, 3, 4,]|[4, 3, 3, 6,] [6, 1 1 4]|[4 3] [0 3 3 6]|[6 3 3 1#] [1# 3 3 5]|[5 4] [0 4, 4, 4]|[4 3 3 2] [2 1 1 7,]|[7, . 6, 6,] [6, 1 7, 6,]|[6, . 5,# 7,] [7, 2 1 7,]|[6, 0] [0 5, 4,# 5,]|[4 4 . 4] [5 4 3 2#]|[4 3 . 7,] [2 1 7, 6,]|[1 7, . 4,] [7, 6, 5, 4,#]|[6, 5,] [0 3, 2,# 3,]|[2 2 . 2] [3 2 1 7,]|[2 1] [0 1 2 1]|[7, 6, 5,# 6,] [7, 1 2 2#]|[3 0] [0 3, 3, 4,]|[4, 3, 3, 6,] [6, 1 1 4]|[4 3] [0 3 3 6]|[6 3 3 1] [1 2 2 1]|[1 7,] [0 3, 3, 4,]|[4, 3, 3, 5,#] [5,# 7, 7, 4]|[4 3] [0 3 2# 3]|[7 5# 5# 3] [3 2 2 1]|[7, 6,] [0 3, 3, 4,]|[4, 3, 3, 6,] [6, 1 1 4]|[4 3] [0 3 3 6]|[6 3 3 1#] [1# 3 3 5]|[5 4] [0 4, 4, 4]|[4 3 3 2] [2 1 1 7,]|[7, . 6, 6,] [6, 1 7, 6,]|[6, . 5,# 7,] [7, 2 1 7,]|[6, 0] 0",
    ch: "-|Am|Am|Am|E7|E7|E7|E7|Am|Am|Am|A7|Dm|Dm|Am|E7|Am|G7|C|G7|C|E7|Am|Dm|E7|Am|Am|Am|E7|E7|E7|E7|Am|Am|Am|A7|Dm|Dm|Am|E7|Am" }),
  arrange({ name: "Waltzing Matilda", by: "Christina Macpherson dan Marie Cowan, 1903", bpm: 100, to: 67, styles: ["oom", "kron"], vow: "aoaoaaaaeaiaaoaaeuaeoeoaeieaeaeieeaaioaaaaiaaiaeouaaiaaiaeouaiaaeiaoaoaaaaeaiaaoaaeuaeoeoaeie",
    mel: "0 0 0 [1 . . 2]|3 3 2 2|[1 . . 2] [3 . . 1] [6, . . 7,] [1 7, 6,]|5, [1 . . 3] 5 [4 . . 3]|2 [2 . . 3] 2 [1 . . 2]|3 3 2 2|[1 . . 2] [3 . . 1] [6, . . 7,] [1 7, 6,]|5, [1 . . 3] 5 [4 . . 3]|2 [1 . . 7,] 1 0|5 [5 . . 5] 5 3|1' [1' . . 1'] 7 6|5 [5 . . 5] 6 5|5 [4 . . 3] 2 [1 . . 2]|3 3 2 2|[1 . . 2] [3 . . 1] [6, . . 7,] [1 7, 6,]|5, [1 . . 3] 5 [4 . . 3]|2 [1 . . 7,] 1 .",
    ch: "-|C G|C F|C|G7|C G|C F|C|G7 C|C|F|C|G7|C G|C F|C|G7 C" }),
  arrange({ name: "Take Me Out to the Ball Game", by: "Albert Von Tilzer, 1908", bpm: 160, beats: 3, to: 63, styles: ["oom", "kron"], vow: "aeauaaoaeauaaoaeoeeauaeaaeaaioaeeaeaeouououoeooaieaieaoaooiaoeooaa",
    mel: "1 0 1'|6 5 3|5 . .|2 . .|1 0 1'|6 5 3|5 . .|. . .|6 5# 6|3 4# 5|6 . 4#|2 . .|6 . 6|6 7 1'|2' 7 6|5 4# 2|1 0 1'|6 5 3|5 . .|2 . 3|1 . 2|3 4# 5|6 . .|. 6 7|1' 0 0|1' 0 0|1' 7 6|5 4# 5|6 . .|7 . .|1' . .|. 0 0",
    ch: "C|C|G7|G7|C|C|G|G|A7|A7|D7|D7|D7|D7|G|G|C|C|G7|G7|C|C7|F|F|C|D7|C|A7|D7|G7|C|C" }),
  arrange({ name: "By the Light of the Silvery Moon", by: "Gus Edwards, 1909", bpm: 132, to: 60, styles: ["kron", "oom"], vow: "aeaiaieeiaueoueoaiaoueaieeiaueoiaeueouiaoueoeeu",
    mel: "0 0 3 4|5 . . .|0 [1' 2'] [3' 2'] 1'|6 . . .|0 2' 1' 6|7 . . .|0 [5 6] [7 6] 5|6 . 3 .|5 . 3 4|5 . . .|0 [1' 2'] [3' 2'] 1'|6 . . .|0 2' 3' 4'|3' 1' 2' 4'|3' [1' 2'] [3' 2'] 1'|3' . . .|0 [1' 2'] [3' 1'] 2'|1' . . .|. . 0 0",
    ch: "-|C|C|D7|D7|G7|G7|C D7|G7|C|C|F A7|Dm G7|C Fm|Am|E7 A7|D7 G7|C|C" }),
  arrange({ name: "Let Me Call You Sweetheart", by: "Leo Friedman, 1910", bpm: 120, beats: 3, to: 59, styles: ["oom", "hold"], vow: "eeoueeaiaioueiaeieaeiieaeuoiieoioeaiaiaiooeeueeoeaeeaiaiaoaeeaiaiao",
    mel: "3 . 5|1' . 2'|3' 5 .|4# . 5|6 . .|6 . .|6 . .|. . .|7 . 6#|7 . 1'|2' 7 .|6 . 7|5 . .|5 . .|5 . .|. 4# 4|3 . 5|1' . 2'|3' 5 .|4# . 5|6 . .|6 . .|2' . .|. . .|2' . 1'|7 . 1'|3' 5 .|4' . 3'|6 . .|7 . .|1' . .|. . .",
    ch: "C|C|C|C|F|A7|D7|D7|G7|G7|G7|G7|C|A7|Dm|G|C|C|C|C|F|A7|D7|D7|F|B7|C|A7|D7|G7|C|C" }),
  arrange({ name: "Core 'ngrato", by: "Salvatore Cardillo, 1911", bpm: 80, beats: 2, to: 62, styles: ["hold"], vow: "aiaiaaeeaiaeaeoeeoeaoaaoeaeoeaaeeooaeaaaaaieaooiiaoeaeooiaeaaeoeaiaieeoeaiaoaa",
    mel: "3' .|[. 7] [7 3' 7]|6 .|. [7 1']|2' .|[. 7] [7 2' 7]|5 .|. .|4 1'|[. 4] [4 1' 4]|3 .|[. 5] [1 3]|5 .|. 3|[3 5 3 1 . .] .|. [3 . . 3]|5 .|[. 0] [5 . . 5]|6 .|[. 6] [7 1']|[7 6 5 6] [7 . . 5]|7 [7 . . 7]|6 [. 5 4 5]|[6 6] [1' 6]|[5 4 3 4] 5|[0 5] [4 3]|4 [. 3]|[2 3] [4 5]|[3 2 1 2] [3 3]|2 [. 1]|1 [. . 3 3]|5 [. . 5 5]|[7 6] [6 7]|[5 6 7 .] [0 0 7 7]|[2' 1'] [1' 2']|[7 1' 2' .] .|1' [2' 3']|[2' 1'] [7 6 5# 6]|1' 1'|[0 1'] [7 6 5 4]|[3 3 4 5] 3|5 .|5 .|. [. 0]|3' .|[. 7] [7 3' 7]|6 6|. [7 1']|2' .|[. 7] [7 2' 7]|5 .|. [5 0]|4 .|1' [. 4]|3 .|[. 5] [1 3]|5 .|3 .|[3 5 3 1 . .] .|. 0",
    ch: "C|C|F|F|G7|G7|C|C|Dm|Dm|C|C|G7|G7|C|C|C|C|Am|Am|Em|Em|F|F|C|C|Dm|Dm|C|G7|C|Em|B7|Em|Dm|G|Am|Am|F|F|C|G7|C|C|Am|Am|F|F|G7|G7|C|C|Dm|Dm|C|C|G|G7|C|C" }),
  arrange({ name: "When Irish Eyes Are Smiling", by: "Ernest R. Ball, 1912", bpm: 132, beats: 3, to: 62, styles: ["oom", "kron"], vow: "eeiaieaaioeiaieaeoiioaaeeiaaieaiaioaeoeaaeaieaaaieaeiaieiaeaeaoaieeaaaei",
    mel: "0 0 5|3 . 3|2 . 1|3 5 .|. 3 1|4 . 6|1' . 6|5 . .|. . [6 7]|1' . 7|1' . 7|6 5 .|4 . 3|6 . 2|2 . 3|2 . .|. . 5|3 . 3|2 . 1|3 5 .|. 3 1|4 . 6|1' . 6|5 . .|5 6 7|1' . 7|2' . 1'|3' . .|5 4# 5|6 7 1'|2' . 1'|1' . .|. . 0",
    ch: "-|C|G7|C|C|F|F|C|C|F|F|C|C|D7|D7|G|G7|C|G7|C|C|F|F|C|C|F|D7|C|A7|D7|G7|C|C" }),
  arrange({ name: "Peg o' My Heart", by: "Fred Fisher, 1913", bpm: 104, to: 61, styles: ["kron", "oom"], vow: "eoaeaieaoeaeaieaoeaeeaieaeaioaieaioaeoeaieaeoaeaieao",
    mel: "0 5 4# 4|[3 5] [6 7] . .|0 6 5 3|[4# 6] [1' 3'] . .|0 2' 1' 6|[6 5] [2' 6] . .|[6 5] [2' 6] . .|[3' 7] [2' 1'] [3 5] [7 6]|[5 5#] [7 6] [5 4#] [4 2]|[3 5] [6 7] . .|0 6 5 3|[4# 6] [1' 3'] . .|0 2' 1' 6|[6 5] [2' 6] . .|[6 5] [2' 6] [. 5] 3'|1' . . .|. 0 0 0",
    ch: "G7|C|C|D7|D7|G7|G7|C|Dm G7|C|C|D7|D7|G7|G7|C|C" }),
  arrange({ name: "La Cumparsita", by: "Gerardo Matos Rodríguez, 1916", bpm: 96, to: 64, styles: ["drum", "hold"], vow: "",
    mel: "0 0 0 [0 0 3 3]|3 2' 7 5#|[0 3] [4 3] 2# [3 . 3 3]|3 3' 1' 6|[0 3] [4 3] 2# [3 . 3 3]|3 2' 7 5#|[0 3] [4 3] 2# [3 . 3 3]|3 3' 1' 6|[0 3] [4 3] 2# 3|2 6 5# 6|[0 3] [4 3] 4 5#|3 [. . 2 1#] 1 .|[0 2#] [3 2] 3 4|2 [. . 1# 1] 7, .|[0 2] [1 7,] 6, 5,#|6, [. 4] [3 2] [1 7,]|6, [. 5,#] 6, .",
    ch: "-|E7|E7|Am|Am|E7|E7|Am|Am|Dm|Dm|Am|Am|E7|E7|Am E7|Am" }),
  arrange({ name: "How Ya Gonna Keep 'Em Down on the Farm?", by: "Walter Donaldson, 1919", bpm: 116, beats: 2, to: 72, styles: ["oom", "kron"], vow: "aoaoaaoaeaieaaoeaoaoaeaieaeoiaeaoaoaaoaeaaeaeaaieaaieaaieaaieaoaoaaoaeaaeaeaeoa",
    mel: "[1 5,] [6, 3,]|[5, 6,] .|[7, 6,#] [7, 5,]|. [. 0]|[7, 6,#] [7, 5,]|. 7,|6, .|[. 0] 0|[1 5,] [6, 3,]|[5, 6,] [. 6,#]|7, 1|1# 2|[3 2#] [3 2]|. [. 2]|[3 2#] [3 2]|[. 0] 0|[1 5,] [6, 3,]|[5, 6,] [. 6,#]|7, 6,|5, [. 0]|7, 6,|[5, 4] .|3 .|. 0|[0 1] [2 1]|[3 1] [2 1]|[3 1] .|[. 0] 0|[0 1] [2 1]|[3 1] [2 1]|[3 1] .|[. 0] 0|[1 5,] [6, 3,]|[5, 6,] .|[7, 6,#] [7, 5,]|. [. 0]|[4 3] [4 3]|. 2|1 .|[. 0] 0",
    ch: "C|A7|G7|G7|G7|C|C|G7|C|D#7|G|A7|D7|D7|G|G7|C|A7|G7|G7|G7|G7|E|E|C7|C7|C7|C7|F|F|D7|D7|C|A7|G7|G7|Dm7|G7|C|C" }),
  arrange({ name: "Let the Rest of the World Go By", by: "Ernest R. Ball, 1919", bpm: 132, beats: 3, to: 70, styles: ["oom", "hold"], vow: "aiieioaeioaeoeiaeieaaeaeiaeoaoieeoaaeeaoeiaiieioaeioaeoeiaeiaieaaiioeaeoaeiaaiaiaeiai",
    mel: "0 0 5,|3 . [3 2#]|3 . 5,|2 . [2 1#]|2 . 5,|2 [. 1#] [2 3]|5 . 5|3 [. 2] [1 2]|3 . 1|6, . 1|4 . 6,|5, . 1|3 . .|2 . 3|2 . 6,|7, . 1|2 . 2#|3 . [3 2#]|3 . 5,|2 . [2 1#]|2 . 5,|2 [. 1#] [2 3]|5 . 4|3 . .|. [. 5,] [4,# 5,]|3 . [3 2#]|3 . 5,|2 . [2 1#]|2 [. 2] [1# 2]|5 . [2 3]|4 . 3|1 . .|. . .",
    ch: "-|C|C|G7|G7|G7|G7|C|C7|F|F|C|A7|D7|D7|G|G7|C|C|G7|G7|G7|Dm|E|E|C|G7|G7|G7|G7|G7|C|C" }),
  arrange({ name: "Somebody Loves Me", by: "George Gershwin, 1924", bpm: 160, to: 68, styles: ["kron", "oom"], vow: "ooeoeeeaoeeeaoeeoeeaoeeeoeeeaoeeeaoeeeoaaoaeaoaaaeoeoeaoaaoeoeoeeaoeeeaoeeeaoeeeeee",
    mel: "5, . 6, 7,|1 . 2 .|0 3 3 1|2# . . .|0 3 3 1|2# . [1 2] [. 1]|1 . . .|. . . 0|5, . 6, 7,|1 . 2 .|0 3 3 1|3 . . .|0 5 5 3|5 . [3 4#] [. 3]|. . . .|0 4 5 6|4 2 3 2|4 2 3 2|4 . . .|6 . . .|3 1 2 1|3 1 2 1|2 . . .|5 . . .|5, . 6, 7,|1 . 2 .|0 3 3 1|2# . . .|5 . . .|1 . 2 .|1 . . .|. 0 0 0",
    ch: "C|Dm7 G7|C|F7|C|F7 G7|C|C|C|Dm7 G7|C|D7 B7|Em|C7 B7|Em|Em7 A7|Dm Gm|Dm Gm|Dm|Dm|Am7 D7|Am7 D7|G7|G7|C|Dm7 G7|C|F7|C Am7|Dm7 G7|C|C" }),
  arrange({ name: "Tea for Two", by: "Vincent Youmans, 1924", bpm: 144, to: 68, styles: ["kron", "oom"], vow: "iuoeuoeuoeuoeuoaueuoeuoeuouaeeeaeeeaeeeaeeeaeeeaeeeooiuoeuoeuoeuoeuoaueuoeuoeuouaeaeaeaeaeaeaeiuoeuoeuo",
    mel: "1 [. 6,] 7, [. 6,]|1 [. 6,] 7, [. 5,]|7, [. 5,] 6, [. 5,]|7, [. 5,] 6, .|1 [. 6,] 7, [. 6,]|1 [. 6,] 7, 5,|3 . . .|. . 0 0|3 [3 1#] 2# [2# 1#]|3 [3 1#] 2# [2# 7,]|2# [2# 7,] 1# [1# 7,]|2# [2# 7,] 1# [1# 1#]|3 [1# 1#] 2# [2# 1#]|3 [1# 1#] 2# 2#|5,# . . .|5, . . .|1 [. 6,] 7, [. 6,]|1 [. 6,] 7, [. 5,]|7, [. 5,] 6, [. 5,]|7, [. 5,] 6, [. 6,]|1 [. 6,] 7, [. 6,]|1 [. 6,] 7, 5,|5 . . .|. . 0 0|6 [. 6] 5 [. 5]|4 [. 4] 3 [. 3]|5 [. 5] 4 [6, 1]|2# [. 1] 2 .|1 [. 6,] 7, [. 6,]|1 [. 6,] 7, 3|1 . . .",
    ch: "Dm7 G7|Dm7 G7|C F7|Em7 A7|Dm7 G7|Dm7 G7|C|C|F#m7 B7|F#m7 B7|E A7|G#m7 C#7|F#m7 B7|F#m7 B7|E|A7|Dm7 G7|Dm7 G7|C F7|Em7 A7|Dm7 G7|Dm7 G7|C7|A7|Dm A7|Dm A7|A7 Dm7|A#7|C|Dm7 G7|C" }),
  arrange({ name: "Strike Up the Band", by: "George Gershwin, 1927", bpm: 152, to: 68, styles: ["oom", "kron"], vow: "iaieaeiaieaeiaieaeoaeaeeaieaeiaieaeiaieaeoaeaeeaaoaeaoaeaaoaeaoaeaoaeaoaeaiaieaeiaieaeoa",
    mel: "0 0 0 [5, . . 4,#]|5, 6, 6, .|. . . [5, . . 4,#]|5, 6,# 7, .|. . . [5, . . 4,#]|5, 7, 7, .|. . [5, 6,] [. 5,]|1 . . .|. . . [1 . . 7,]|1 2 2 .|. . . [1 . . 7,]|1 2# 3 .|. . . [1 . . 7,]|1 3 3 .|. . [1 2] [. 1]|4 . . .|. . 5 4|3 [3 1] 3 [3 1]|3 . 4 3|2 [2 7,] 2 [2 7,]|2 . 3 2|1 [1 6,] 1 [1 6,]|1 . 1 3|5 . . .|. . [5 0] [5, . . 4,#]|5, 6, 6, .|. . . [3 . . 2#]|3 5 5 .|. . . 0|4 . 3 2|6 5 . 3|1 . . .|. 0 0 0",
    ch: "-|C|C|A7|A7|Dm7|G7|C|C7|F|F|D7|D7|Gm7|C7|F|G7|C|C7 A7|Dm7 G7|G7 E7|Am7|D7|Dm7|G7|C|C|Em7|A7|Dm7|G7|C|C" }),
  arrange({ name: "Hark! The Herald Angels Sing", by: "Felix Mendelssohn, 1840", bpm: 112, to: 68, styles: ["hold", "oom"], vow: "aeeaiaeaoeoeeeaaieaeiaeeaeeaoeiaeaeeaieeeoaieaeiaeeaoaieieeaeiaeeiaeeaooiaeiaeeaaeiaeeiaeeaaee",
    mel: "5, 1 1 [. 7,]|1 3 3 2|5 5 5 [. 4]|3 2 3 .|5, 1 1 [. 7,]|1 3 3 2|5 2 2 7,|7, 6, 5, .|5 5 5 1|4 3 3 2|5 5 5 1|4 3 3 2|6 6 6 5|4 3 4 .|2 [3 4] 5 [. 1]|1 2 3 .|6 [. 6] 6 5|4 3 4 .|2 [3 4] 5 [. 1]|1 2 1 .",
    ch: "C|C|G|C|C|C|G|G7 C|C|F|C|F|F|F|C G7|C|F|F|C G7|C" }),
  arrange({ name: "O Come, All Ye Faithful", by: "John Francis Wade, sekitar 1751", bpm: 100, to: 69, styles: ["hold", "oom"], vow: "oooeaeaiaeoeoaiaeaeoaeieoaeeoeoaoeieooeaoaoeaieoaeaooeaooeaieooeaoaoe",
    mel: "0 0 0 1|1 . 5, 1|2 . 5, .|3 2 3 4|3 . 2 1|1 . 7, 6,|7, 1 2 3|7, . 6, [. 5,]|5, . . 0|5 . 4 3|4 . 3 .|2 3 1 2|7, [. 6,] 5, 1|1 7, 1 2|1 . 5, 3|3 2 3 4|3 . 2 3|4 3 2 1|7, . 1 4|3 . 2 [. 1]|1 . . 0",
    ch: "-|C|G|C F|C G|Am G|G C|G D|G G7|C F|Dm Am|Dm Am|G|C G|C G|C F|C G|Dm C|G C|C G7|C" }),
  arrange({ name: "The First Noel", by: "Lagu Natal Inggris", bpm: 112, beats: 3, to: 64, styles: ["hold", "oom"], vow: "eoeoeeeeaoeoeeeeieaieaeeaeoeoeeeeaoeoeeeeieaieaeeaeoeoeeeeoeoeoeiieieeaiieeoe",
    mel: "0 0 [3 2]|1 [. 2] [3 4]|5 . [6 7]|1' 7 6|5 . [6 7]|1' 7 6|5 6 7|1' 5 4|3 . [3 2]|1 [. 2] [3 4]|5 . [6 7]|1' 7 6|5 . [6 7]|1' 7 6|5 6 7|1' 5 4|3 . [3 2]|1 [. 2] [3 4]|5 . [1' 7]|6 . 6|5 . .|1' 7 6|5 6 7|1' 5 4|3 . .",
    ch: "-|C|C|F|C|F|C F G7|C G7|C|C|C|F|C|F|C F G7|C G7|C|C|C|F|C|Am Em F|G7|C G7|C" }),
  arrange({ name: "God Rest Ye Merry, Gentlemen", by: "Lagu Natal Inggris", bpm: 116, to: 68, styles: ["oom", "kron"], vow: "oeeeeeeeeooaaeaeaoeeeeeeeeooaaeaeaeeeeaiaiaaooaaaoioooaiioaioaoooaoeaoeaioooaiioaioa",
    mel: "0 0 0 6,|6, 3 3 2|1 7, 6, 5,|6, 7, 1 2|3 . . 6,|6, 3 3 2|1 7, 6, 5,|6, 7, 1 2|3 . . 3|4 2 3 4|5 6 3 2|1 6, 7, 1|2 . 1 2|3 . 4 3|3 2 1 7,|6, . [1 7,] 6,|2 . 1 2|3 4 5 6|3 2 1 7,|6, . . 0",
    ch: "-|Am|Am|F|E7|Am|Am|F|E7|Dm|C|Am|G|C|Dm|Am|G|C|Dm|Am" }),
  arrange({ name: "We Three Kings", by: "John Henry Hopkins Jr., 1857", bpm: 66, beats: 2, to: 69, styles: ["oom", "kron"], vow: "ieieooeiaeieooeiaeooeooeoeoaaaoaoeooaoeoaaoaoaooeoooaoo",
    mel: "[3 . 2] [1 . 6,]|[7, 1 7,] 6,|[3 . 2] [1 . 6,]|[7, 1 7,] 6,|[1 . 1] [2 . 2]|[3 . 3] [5 4 3]|[2 3 2] [1 . 7,]|6, .|[1 . 1] [1 . 5,]|[1 . 6,] 1|[1 . 1] [1 . 5,]|[1 . 6,] 1|[1 . 1] [2 . 3]|[4 . 3] [2 . 3]|[1 . 1] [1 . 5,]|[1 . 6,] 1",
    ch: "Am|E7 Am|Am|E7 Am|Am G|C|Dm E7|Am G7|C|F C|C|F C|Am C|F G|C|F C" }),
  arrange({ name: "Ding Dong Merrily on High", by: "Thoinot Arbeau, 1589", bpm: 108, to: 69, styles: ["oom", "kron"], vow: "ioeiaioiieieiaieaiaieoieiaeieaeieaoaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaeeeeioaeeoeiaeie",
    mel: "1 1 [2 1] [7, 6,]|5, . . 5,|6, 1 1 7,|1 . 1 .|1 1 [2 1] [7, 6,]|5, . . 5,|6, 1 1 7,|1 . 1 .|5 [. 4] [3 4] [5 3]|4 [. 3] [2 3] [4 2]|3 [. 2] [1 2] [3 1]|2 [. 1] [7, 1] [2 7,]|1 [. 7,] [6, 7,] [1 6,]|7, [. 6,] 5, 5,|6, 1 1 7,|1 . 1 .",
    ch: "C Dm|G|F G7|C|C Dm|G|F G7|C|C|F Dm|C Am|G Em|Am F|G|F G7|C" }),
  arrange({ name: "Go Tell It on the Mountain", by: "Lagu spiritual Amerika", bpm: 112, to: 68, styles: ["oom", "kron"], vow: "oeieoeooeeoeaoeaoeeoeeiiiaeaeeoeeaeeeaieiaieeiaeoeoaeaeooeieoeooeeoeaoeaoeeoeeiiiaeaeeoe",
    mel: "3 . [3 . . 2] [1 . . 6,]|5, . 1 .|[2 2] [. 2] 1 2|3 5 6 5|3 . [3 . . 2] [1 . . 6,]|5, . 1 1|2 2 3 2|1 . . 1|3 5 5 6|5 3 . 1|2 2 1 2|3 . . 1|3 5 5 6|5 3 . 1|2 2 1 6,|5, . 0 0|3 . [3 . . 2] [1 . . 6,]|5, . 1 .|[2 2] [. 2] 1 2|3 5 6 5|3 . [3 . . 2] [1 . . 6,]|5, . 1 1|2 2 3 2|1 . . 0",
    ch: "C|C|G|C|C|Am|G|C|C|C|G|C|C|Am|D7|G G7|C|C|G|C|C|Am|G|C" }),
  arrange({ name: "Il est né, le divin Enfant", by: "Lagu Natal Prancis", bpm: 120, to: 68, styles: ["oom", "kron"], vow: "ieeeiaieeaeieaiaeaeaieeeiaieeaeieaiaeaeaeeeaeeeaeeeeaeaaeeeaeeeaeeeeaeaaieeeiaieeaeieaiaeaeaieeeiaieeaeieaiaeaea",
    mel: "5, 1 1 [3 1]|5, 1 1 .|1 [1 2] 3 [4 3]|2 1 2 2|5, 1 1 [3 1]|5, 1 1 .|1 [1 2] 3 [4 3]|2 5 1 .|3 4 5 [4 3]|4 6 5 .|3 4 5 [6 5]|4 3 3 2|3 4 5 [4 3]|4 6 5 .|3 4 5 [6 5]|4 3 2 .|5, 1 1 [3 1]|5, 1 1 .|1 [1 2] 3 [4 3]|2 1 2 2|5, 1 1 [3 1]|5, 1 1 .|1 [1 2] 3 [4 3]|2 5 1 .",
    ch: "C|Am C|C Am|Dm G7|C|Am C|Am|G7 C|C|F C|C Em|F G7|C|F C|Em|Dm G7|C|Am C|C Am|Dm G7|C|Am C|Am|G7 C" }),
  arrange({ name: "Kalinka", by: "Ivan Larionov, 1860", bpm: 132, beats: 2, to: 68, styles: ["oom", "oom"], vow: "aiaaiaiaaiaaaiaaaiaiaaiaaiaaaiaaaiaaiaaiaaoeoaeaaooaeaaoaeaeaeoeeoaoeaaoaeaaoaeaeaeoeeoaoeaa",
    mel: "0 3|2 [7, 1]|2 [7, 1]|2 [1 7,]|6, [3 3]|[2 . . 1] [7, 1]|2 [7, 1]|2 [1 7,]|6, 3|2 [7, 1]|2 [7, 1]|2 [1 7,]|6, [3 3]|[2 . . 1] [7, 1]|2 [7, 1]|2 [1 7,]|6, 0|6 .|5 .|[3 5] [4 . 3 2]|1 5,|[3 5] [4 . 3 2]|1 5,|6, [6, 7,]|[2 1] [7, 6,]|5, 5,|5, 5|[3 5] [2 3]|1 5,|[3 5] [2 3]|1 5,|6, [6, 7,]|[2 1] [7, 6,]|5 4|3 .|0 3|2 [7, 1]|2 [7, 1]|2 [1 7,]|6, [3 3]|[2 . . 1] [7, 1]|2 [7, 1]|2 [1 7,]|6, 0",
    ch: "-|E7|E7|E7|Am|E7|E7|E7|Am|E7|E7|E7|Am|E7|E7|E7|Am|Am|G7|C G7|C|C G7|C|F|D7|G|G|C G7|C|C G7|C|F|D7|G|E7|E7|E7|E7|E7|Am|E7|E7|E7|Am" }),
  arrange({ name: "Ochi chyornye", by: "Florian Hermann, 1884", bpm: 120, beats: 3, to: 65, styles: ["hold", "oom", "kron"], vow: "oioioeeoioioeeoioeoieoiaieoeeoieoiaieoeeoieoiaieo",
    mel: "0 2# 3|4 [. 3] 3|0 2# 3|4 [. 3] 3|0 3 6|6 [. 5#] 5|0 7 1'|7 [. 6] 6|0 6 1'|1' [. 7] 4|0 1' 7|7 [. 6] 3|0 2# 3|4 [. 3] 3|0 7, 1|7, [. 6,] 6,",
    ch: "-|E7|E7|Am|Am|E7|E7|Am|Am|Dm|Dm|Am|Am|E7|E7|Am" }),
  arrange({ name: "Dorogoi dlinnoyu", by: "Boris Fomin, 1924", bpm: 168, to: 62, styles: ["oom"], vow: "eaiaoeeaoeaeaiaeoeeoaieaaoaeaeieeaeiaieaaeoaeaoeaiaoaeieiaeaeeaieaeeaieaoaeaoeieaieoaeaeaeoeeaeiaieaaeoaeaoeaiaoaeieiaeaeeaieaee",
    mel: "[3 3] [3 3] 1' 7|[2' 1'] 7 6 .|[3 3] [4 5] 6 [. 3]|[4 3] 2 . .|[6 6] [7 1'] 2' [. 1']|[7 6] 1' 6 .|[6 6] [7 1'] [3' 3'] [2'# 1']|7 . . [0 3]|1' . 7 .|7 [. 6] 6 .|. 6 6 5|5 [. 4] 4 .|. 2 3 4|5 . . 6|7 [. 6] 5 4|3 . . .|. 1 2 3|5 [. 4] 4 .|. 6 6 4|3 [. 3] 3 .|. 6 7 1'|3' . . 2'|1' 7 6 5#|6 [. 3] 1' .|7 . . .|7 [. 6] 6 .|. 6 6 5|5 [. 4] 4 .|. 2 3 4|5 . . 6|7 [. 6] 5 4|3 . . .|. 1 2 3|5 [. 4] 4 .|. 6 6 4|3 [. 3] 3 .|. 6 7 1'|3' . . 2'|1' 7 6 5#|6 . . .",
    ch: "E7|Am|A7|Dm|Am|Am|Am E7|E7|E7|Am|Am A7|Dm|Dm|G7|G7|C|A7|Dm|Dm|Am|Am|E7|E7|Am E7|E7|Am|Am A7|Dm|Dm|G7|G7|C|A7|Dm|Dm|Am|Am|E7|E7|Am" }),
  arrange({ name: "Dve gitary", by: "Lagu gipsi Rusia", bpm: 120, to: 65, styles: ["kron", "oom"], vow: "aeaiaeaeaiaeeieaeaoeaoeaoeaoeaoeiaeeaoeaoeaeiaeoaoaeaeoaieaeaoeoaoeiaeaeaieaeaoeaoaeaeaoeiaeaeoaieaeaoeoaoeiaeaea",
    mel: "[0 2] [4 6] 7 6|[0 1] [3 6] 7 6|0 6 [. 5#] [4# 5#]|6 . 0 0|0 [5 . . 4] 5 4|0 [4 . . 3] 4 3|0 [3 . . 2] 3 [. 2]|2 1 0 0|0 [1 7,] [5 4] [4 3]|3 . 0 0|[0 3] [. 3] . [4# 5#]|7 . 6 .|[0 5] [. 4] 4 .|[0 4] [. 3] 3 .|3 [2 2] 3 2|2 [. 1] 1 .|7 [. 7] 7 7|7 [. 6] 6 .|6 [5# 5#] 4# [5# 5#]|6 [. 6] 6 0|[0 5] [. 4] 4 .|[0 4] [. 3] 3 .|3 [2 2] 3 2|2 [. 1] 1 .|7 [. 7] 7 7|7 [. 6] 6 .|6 [5# 5#] 4# [5# 5#]|6 [. 6] 6 0",
    ch: "Dm|Am|E7|Am|Dm|Am|E7|Am|Dm|Am|E7|Am|Dm|Am|E7|F|Dm|Am|E7|Am|Dm|Am|E7|F|Dm|Am|E7|Am" }),
  arrange({ name: "Funiculì, funiculà", by: "Luigi Denza, 1880", bpm: 92, beats: 2, to: 63, styles: ["oom"], vow: "uiuaaaeaeaoeiaeiaiaeiaaaeiaeuaaeiaeioaaioaaioaioaaaaaaaaaaaaaaaaoaaoaaoaaoaaoaaaaaaaaaaaaaaaaaaaaaaoaaoaoaiaoaaoaaaoaoaauiuauiuauiuauiuaauiuauiuaaaa",
    mel: "0 5|1' .|[. . 1'] [7 . 7]|[5 . 5] [6 . 6]|3 3|[. . 3] [2 . 1]|1 .|[0 0 3] [2 . 1]|1 .|[. 0 0] 5|1' .|[. . 1'] [7 . 7]|[5 . 5] [6 . 6]|3 3|[. . 3] [2 . 1]|1 .|[0 0 3] [2 . 1]|1 .|[. 0 0] 3|3 .|[. . 3] [4# . 4#]|[3 . 3] [4# . 4#]|3 3|[. . 7,] [7, . 7,]|7, .|[0 0 7,] [7, . 7,]|7, .|[. 0 0] 5|5 .|[. . 5] [6 . 6]|[5 . 5] [6 . 6]|5 5|[. . 2] [2 . 2]|2 .|[0 0 2] [2 . 2]|2 .|[. 0 0] 0|7 [6 0 0]|7 [6 0 0]|[1' . 7] [6 . 1']|7 0|7 [6 0 0]|7 [6 0 0]|[1' . 7] [6 . 1']|[5 . 3] [3 . 3]|[3 . 3] [3 . 3]|[3 . 3] [3 . 3]|[3 . 3] [3 . 3]|1' .|[2' . 1'] [6 . 1']|[5 . 3] [3 . 4]|[5 . 4] [3 . 2]|1 0",
    ch: "-|C|C|C|C|G7|C|G7|C|C|C|C|C|C|G7|C|G7|C|C|Em|Em B7|Em B7|Em|Em B7|Em|Em B7|Em|Em|G|G D7|G D7|G|G D7|G|G D7|G|G7|G7|G7|F|G7|G7|G7|F|C|E7|Am|E7|Am|F|C|G7|C" }),
  arrange({ name: "Santa Lucia", by: "Teodoro Cottrau, 1849", bpm: 116, beats: 3, to: 58, styles: ["hold", "oom"], vow: "uaeuiaaeeeaoaiaeoeaoeoeooeoeuaeuiaaeeeaoaiaeoeaoeoeooeoeeieaieaeaaioaaaiaaiaaiaaaiaeaieaeaaioaaaiaaiaaiaaaiaaaaaaaaaaaaaaa",
    mel: "5 5 [. 1']|[1' 7] 7 .|4 4 [. 6]|[6 5] 5 .|3 6 5|[5 4#] 4 .|4 3 2|6 5 .|5 5 [. 1']|[1' 7] 7 .|4 4 [. 6]|[6 5] 5 .|3 6 5|[5 4#] 4 .|4 3 2|6 5 .|3' 2' 1'|[7 6] 2' .|2' 1' 6|[4# 5] 1' .|[3' 1'] [1' 5] [5 3]|[4 2'] 2' .|2' 6 [. 7]|2' 1' .|3' 2' 1'|[7 6] 2' .|2' 1' 6|[4# 5] 1' .|[3' 1'] [1' 5] [5 3]|[4 2'] 2' .|2' 3' [. 2']|2' 1' .|[5 6] [7 1'] [2' 3']|[4' 3'] 6' [. 5']|[1' 7] 3' [. 2']|1' . 0",
    ch: "C|G7|F|C|A7|Dm|G7|C|C|G7|F|C|A7|Dm|G7|C|C|Dm|F|C|C|Dm|G7|C|C|Dm|F|C|C|Dm|G7|C|C|C|G7|C" }),
  arrange({ name: "Kōjō no tsuki", by: "Rentarō Taki, 1901", bpm: 80, to: 65, styles: ["hold", "arp"], vow: "aoooaoeaoaeeaoaeoaoooaoeaoaeeaoaeoaoioaeaeaeooaoaoaoooaoeaoaeeaoaeo",
    mel: "3 3 6 7|1' 7 6 .|4 4 3 2|3 . . 0|3 3 6 7|1' 7 6 .|4 2 3 [. 3]|6, . . 0|1 1 7, 6,|4 [. 4] 3 .|2 3 4 [. 4]|3 . . 0|3 3 6 7|1' 7 6 .|4 2 3 [. 3]|6, . . 0",
    ch: "Am|Am|Dm|E7|Am|Am|Dm E7|Am|Am|Dm Am|Dm|E7|Am|Am|Dm E7|Am" }),
  arrange({ name: "Gondora no uta", by: "Shinpei Nakayama, 1915", bpm: 56, beats: 2, to: 62, styles: ["arp", "hold", "kron"], vow: "iooiiaioeoioaaoiioiooeaoaioeoeoaioeoaiaiaoieaoioaieieaioaoeoaoieaio",
    mel: "[1 . 1] [1 2 3]|[5 3 1'] 5|[5 6 5] [3 1 5]|3 [. . 0]|[1 . 1] [1 2 3]|[5 3 1'] 5|[1 2 6] [5 2 3]|1 [. . 0]|[5 . 5] [5 3' 2']|[1' 3 6] 5|[1 . 2] [3 1 6]|5 [3 . 0]|[1 2 3] [5 1' 6]|[2' 1' 6] 5|[1 2 6] [5 2 3]|1 [. . 0]",
    ch: "C|C|C|C|C|C|F G7|C|G|C|C|G C|F|G7|F G7|C" }),
  arrange({ name: "Takeda no komoriuta", by: "Lagu pengantar tidur Jepang", bpm: 72, to: 69, styles: ["hold", "arp", "hold"], vow: "oooaeoaeiaaaoiaoiaioaaeaaoaeoia",
    mel: "5, [6, 1] 2 [2 3]|2 . 1 6,|6, [1 2] 3 [3 2]|2 . . 0|5, [6, 1] 2 [2 5]|3 . 2 1|6, [6, 1] 1 [1 6,]|6, . . 0",
    ch: "Am|Dm|Am|Dm|Am Dm|Am|Am|Am" }),
  arrange({ name: "Marechiare", by: "Francesco Paolo Tosti, 1886", bpm: 92, beats: 2, to: 65, styles: ["oom", "arp"], vow: "aeaeaeaieaoeiaoaeaeeaeaoeaeaaeaieaoeiaeaoaieaeaaeaeiaeaaeoaieaeaeiaeaiaaeoaeaieaeaieaeaeaeia",
    mel: "0 [3 3]|6 [6 7]|[1' 7] [6 . . 5#]|6 [6 6]|[6 6] [7 6]|[5 4] [3 4]|[3 . . 2] [1 . . 7,]|6, .|[. 0] 0|0 [3 3]|6 [6 7]|[1' 7] [6 . . 5#]|6 [6 6]|[6 6] [7 6]|[5 . . 4#] [5 6]|[5 . . 4] [3 . . 2]|[1 0] [3 3]|3 [3 3]|[3 2#] [3 4]|[3 . . 2] [1 . . 7,]|6, .|[. 0] 0|0 [3 . . 3]|6 [6 7]|1'# [7 . . 6]|4# [4# 4#]|4# [5# 6]|[5# 4#] [3 . . 4#]|4# 3|1# [6 6]|6 [7 1'#]|7 6|6 [7 1'#]|[6 6] [6 6]|7 [6 7]|[6 5#] [4# . . 3]|5# 3|[1# 3] [3 3]|3 [3 3]|[3 . . 2#] [3 4]|[3 . . 2] [1 . . 7,]|6, .|[. 0] 6|5# [. 4]|[3 4] [3 4]|3 .|[. 0] 6|5# [. 4]|[3 4] [3 4]|3 .|[. 1'] [1' 1']|6# [. 4]|[2 7] [7 7]|6 [. 3]|1' 3|[3 . . 2#] [3 4]|[3 . . 2] [1 . . 7,]|6, .|[. 0] 0",
    ch: "-|Am|Dm|Am|Am|Dm|E7|Am|Am|-|Am|Dm|Am|Am|C|G7|C|E7|Am|E7|Am|Am|E7|A|A|D|D|E7|E7|A|A7|D|A7|D|D|A|E7|A|E7|Am|E7|Am|Am|E7|E7|Am|Am|E7|E7|Am|Am|A#|E7|Am|Am|Am|E7|Am|Am" }),
  arrange({ name: "Hevenu Shalom Aleichem", by: "Lagu rakyat Ibrani", bpm: 120, to: 69, styles: ["oom", "kron"], vow: "eeuaoaeeeeuaoaeeeeuaoaeeeeuaoaoaoaoaeeeeuaoaeeeeuaoaeeeeuaoaeeeeuaoaoaoaoaeeeeuaoaeee",
    mel: "0 0 [0 3,] [6, 1]|3 . 1 [. 7,]|7, 6, [0 6,] [1 3]|6 . 4 [. 3]|3 2 [0 2] [3 4]|3 [. 7,] 3 [. 2]|2 1 [0 7,] [1 2]|3 3 3 3|[3 . . 2] [1 2] [3 3,] [6, 1]|3 . 1 [. 7,]|7, 6, [0 6,] [1 3]|6 . 4 [. 3]|3 2 [0 2] [3 4]|3 [. 7,] 3 [. 2]|2 1 [0 7,] [1 2]|3 3 3 3|[3 . . 2] [1 7,] 6, .",
    ch: "-|Am|Am|Dm|Dm|E7|Am|E7|E7|Am|Am|Dm|Dm|E7|Am|E7|E7 Am" }),
  arrange({ name: "La raspa", by: "Lagu rakyat Meksiko", bpm: 112, beats: 2, to: 70, styles: ["oom", "kron"], vow: "",
    mel: "0 [0 0 5,]|[1 . 5,] [1 . 5,]|[1 0 0] [0 0 5,]|[1 2 1] [7, . 1]|[2 0 0] [0 0 5,]|[7, . 5,] [7, . 5,]|[7, 0 0] [0 0 5,]|[7, 1 7,] [6, . 7,]|[1 0 0] [3 . 5]|[1 1 1] [1 7, 1]|[2 0 0] [2 . 4]|[7, 7, 7,] [7, 6, 7,]|[1 0 0] [3 . 5]|[1 1 1] [1 7, 1]|[2 0 0] [2 . 4]|[7, 7, 7,] [7, 6, 7,]|[1 0 0] [0 0 5,]|[1 . 5,] [1 . 5,]|[1 0 0] [0 0 5,]|[1 2 1] [7, . 1]|[2 0 0] [0 0 5,]|[7, . 5,] [7, . 5,]|[7, 0 0] [0 0 5,]|[7, 1 7,] [6, . 7,]|[1 0 0] [0 5 4#]|[5 3 2#] [3 1 7,]|[1 . 5,] [. 3, 4,]|[5, 6, 7,] [1 2 3]|[4 . 2] [. 4 3]|[4 2 1#] [2 7, 6,#]|[7, . 5,] [. 5 4#]|[5 6 5] [4 3 2]|[1 0 0] 0",
    ch: "-|C|C|C|G7|G7|G7|G7|C|C|G7|G7|C|C|G7|G7|C|C|C|C|G7|G7|G7|G7|C|C|C|C|G7|G7|G7|G7|C" }),
  arrange({ name: "Sobre las olas", by: "Juventino Rosas, 1888", bpm: 168, beats: 3, to: 69, styles: ["oom", "hold"], vow: "",
    mel: "3, [. 2,#] [3, 5,]|1 . [7, 1]|[2 1] [7, 1] [3, 5,]|7, [. 0] 0|4, [. 3,] [4, 5,]|7, . [6,# 7,]|[1 7,] [6,# 7,] [4, 7,]|3, [. 0] 0|3, [. 2,#] [3, 5,]|1 . [7, 1]|[2 1] [7, 1] [3, 5,]|6, [. 0] 0|6, [. 2] [4 6]|5 . [4 3]|[2 1] [7, 6,] [7, 2]|1 [. 0] [0 3]|[3 2#] [3 1'] [7 . . 6]|1' . [7 6]|[3 2#] [3 6] [5 . . 4]|7, [. 0] 0|[7, 6,#] [7, 6] [5 . . 4#]|6 . [5 4]|[7, 6,#] [7, 4] [3 2]|1 [. 0] [0 3]|[3 2#] [3 1'] [7 . . 6]|1' . [7 6]|[3 2#] [3 6] [5 . . 4]|6, [. 0] 0|[6, 5,#] [6, 4] [3 2]|1 . [7, 6,#]|[7, 2] [4 6] [. 5]|1 [. 0] 0|3, [. 2,#] [3, 5,]|1 . [7, 1]|[2 1] [7, 1] [3, 5,]|7, [. 0] 0|4, [. 3,] [4, 5,]|7, . [6,# 7,]|[1 7,] [6,# 7,] [4, 7,]|3, [. 0] 0|3, [. 2,#] [3, 5,]|1 . [7, 1]|[2 1] [7, 1] [3, 5,]|6, [. 0] 0|6, [. 2] [4 6]|5 . [4 3]|[2 1] [7, 6,] [7, 2]|1 [. 0] 0",
    ch: "C|C|C|G7|Dm|G7|G7|C|C|C|C|F|Dm|C|G7|C|C|C|C|G7|G7|G7|G7|C|C|C|A7|Dm|Dm|C|G7|C|C|C|C|G7|Dm|G7|G7|C|C|C|C|F|Dm|C|G7|C" }),
  arrange({ name: "My Wild Irish Rose", by: "Chauncey Olcott, 1899", bpm: 144, beats: 3, to: 60, styles: ["oom", "hold"], vow: "aiaiaioaeooaioeaeaiaiaioaeeiaaiiaaoaeeoiaaioeeooaeeaeoaiaiioaeeiaaoeeaiaiioaeeiaaoeeaoe",
    mel: "0 0 [3 4]|5 6 7|1' 3' [. 2']|2' 1' 6|1' . [3 4]|5 6 1'|2' 3' [. 2']|2' . .|. . [3 4]|5 6 7|1' 3' [. 2']|2' 1' 6|1' . [3 4]|5 6 1'|2' 1' [. 7]|1' . .|. . 5|3' . .|3' . 2'|1' . .|. . 1'|1' 1' .|7 . 6|5 . .|. . [3 3]|4 5 6|5 . 3|4 5 6|5 . [7 1']|6 . .|3' . 2'|2' . .|. . 5|3' . .|3' . 2'|1' . .|. . 1'|1' 1' .|7 . 6|5 . .|. . [3 3]|4 5 6|5 . 3|4 5 6|5 . [7 1']|6 7 1'|2' 1' 7|1' . .|. . .",
    ch: "-|C|C|F|C|C|D7|G7|G7|C|C|F|C|C|G7|C|C|C|G7|C|C7|F|G7|C|C|F|C|F|C|D7|D7|G7|G7|C|G7|C|C7|F|G7|C|C|F|C|F|C|D7|G7|C|C" }),
  arrange({ name: "Danny Boy", by: "Londonderry Air, lagu rakyat Irlandia", bpm: 66, to: 63, styles: ["hold", "arp"], vow: "oaoaeieaoieaeieaioeoeaioaeioeioeaoaeaeoaeeaeeiaieaoaeiaeeioaoaieaoaeieoaieaieoaeaoaeioi",
    mel: "0 0 [0 7,] [1 2]|3 [. 2] [3 6] [5 3]|[2 1] 6, [. 1] [3 4]|5 [. 6] [5 3] [1 3]|2 . [0 7,] [1 2]|3 [. 2] [3 6] [5 3]|[2 1] 6, [. 7,] [1 2]|3 [. 4] [3 2] [1 2]|1 . [0 5] [6 7]|1' [. 7] [7 6] [5 6]|[5 3] 1 [. 5] [6 7]|1' [. 7] [7 6] [5 3]|2 . [0 5] [6 5]|3' [. 2'] [2' 1'] [6 1']|[5 3] 1 [. 7,] [1 2]|[3 6] [5 3] [2 1] [6, 7,]|1 . 0 0",
    ch: "-|C Am|Am F|C|G|C Am|Am G|C G|C|F C|C|F C|G|C Am|C G|Am G|C" }),
  arrange({ name: "In the Sweet By and By", by: "Joseph P. Webster, 1868", bpm: 96, to: 69, styles: ["hold", "oom"], vow: "eaaaeaieaeaeaeiaeaioeaiaaeaeaaeaieaeaieaeaieaieaiaieaieieaieaiaiaaeeiaieaieaieaieaieai",
    mel: "0 0 0 [1 . . 2]|3 [2 1] 2 [1 6,]|5, . 0 [1 . . 2]|3 [3 . . 3] 5 [5 . . 3]|2 . . [1 . . 2]|3 [2 1] 2 [1 6,]|5, . 0 [1 . . 2]|3 [2 1] 2 [1 7,]|1 . . [3 . . 4]|5 . . [5 . . 3]|2 . . [2 . . 3]|4 [4 4] 4 [3 2]|3 . . [3 . . 4]|5 . . [3 . . 2]|1 . . [1 6,]|5, [1 3] 2 [1 7,]|1 . . 0",
    ch: "-|C F|C|C|G7|C F|C|C G7|C|C|Dm G7|F G7|C|C C7|F|C G7|C" }),
  arrange({ name: "Look for the Silver Lining", by: "Jerome Kern, 1920", bpm: 112, to: 65, styles: ["hold", "arp"], vow: "ooaieiiieiaeaoeieaioaeiaeioaeaeaoeaieiaeaoiaeoaeiaoioaieiiieiaeaoeieaioaeiaeioaeaeaoeaieiaeaoi",
    mel: "3 . 3 .|. 4# 2 3|1 . 1 .|. 2 3 4|5 . 5 .|1' 7 . 6|5 . . .|. 1 2 3|4 . 4 .|. 6, 7, 2|5 . 5 .|. 3 5 6|1' [. 0] 1' .|. . 7 .|5 [. 6] 5 [. 6]|5 [. 6] 4 [. 5]|3 . 3 .|. 4# 2 3|1 . 1 .|. 2 3 4|5 . 5 .|5 4 . 3|6 . . .|. 6 5# 6|2' . 7 .|. 1' 6 7|5 . 5 .|. 3 7 6|4 . 4 .|[4 5] 3 . 2|1 . . .|. . 0 0",
    ch: "C|Dm7 G7|C|Dm7 G7|C|F|C|Am7|Dm7|G7|C|C|Am7|D7|Dm7|G7|C|Dm7 G7|C|C|Gm7|C7|F|F|Am7|D7 B7|Em7|A7|Fm|G7|C|C" }),
  arrange({ name: "Arirang", by: "Lagu rakyat Korea", bpm: 92, beats: 3, to: 71, styles: ["hold", "arp", "hold", "oom"], vow: "aiaaiaaaioaiaaiaoeoaeaaaaa",
    mel: "5, [. 6,] [5, 6,]|1 [. 2] [1 2]|3 [2 3 2] [1 6,]|5, [. 6,] [5, 6,]|1 [. 2] [1 2]|[3 2] [1 6,] [5, 6,]|1 [. 2] 1|1 . .",
    ch: "C|C|C|G|C|Am|F|C" }),
  arrange({ name: "Troika", by: "Lagu rakyat Rusia", bpm: 132, to: 71, styles: ["oom", "kron"], vow: "oiaaioaoaioaaioaoaiaoeaioaaoeaoaiaaoeaoaiaaoeaoaiaaoeaoaiaaoe",
    mel: "[0 3] [. 2] 1 7,|6, 5,# 6, 3,|[0 3] [. 2] 1 7,|6, 5,# 6, 5,|[0 5] [. 4] 4 3|[0 3] [. 2] 2 1|[0 7,] [1 2] 3 3,|[1 7,] [6, 5,#] 6, 0|1 . [. 1] [7, 6,]|7, . [. 7,] [6, 5,#]|6, . [. 6,] [7, 6,]|5,# 3, 3, .|1 . [. 1] [7, 1]|2 . [. 2] [1 2]|3 [. 2] 1 7,|6, 5,# 6, 0",
    ch: "Am E7 Am E7|Am E7 Am E7|Am E7 Am E7|Am E7 Am G7|G7 C|E7 Am|Dm Am|E7 Am|Am|E7|Am|E7|Am|Dm|Am E7|Am E7 Am Am" }),
  arrange({ name: "Sōran bushi", by: "Lagu rakyat Hokkaido, Jepang", bpm: 96, beats: 2, to: 71, styles: ["hold", "kron", "oom"], vow: "aeaeoaioaiaoaeaieaeeoaaeoaoaeaaiaeaaioaoeaioaieaeaoaioaio",
    mel: "5, [6, 1]|3 [2 1]|3 [2 1]|2 [1 5,]|6, [1 5,]|6, 6,|0 0|[0 2] [3 3]|[2 3] [3 3]|[2 3] [3 3]|[2 1] 6,|[0 3,] [5, 3,]|[5, 6,] [2 1]|[0 2] [3 1]|[6, 5,] [1 6,]|[6, 0] [5, 5,]|[6, 1] 3|3, [. 5]|[2 1] [. 5,]|6, 6,|6, 0",
    ch: "C|C|C|C|Dm|Dm|Dm|C|C|C|Dm|Dm|C|C|Dm|Dm|Dm|C|C|Dm|Dm" }),
  arrange({ name: "The Holly and the Ivy", by: "Lagu Natal Inggris", bpm: 112, beats: 3, to: 68, styles: ["hold", "oom"], vow: "eoieaieiieeaeooeieieaaeoieaeioeaeoeeoieaieiieeaeooeieieaaeoieaeioeaeoe",
    mel: "0 0 1|[1 1] 1 6|5 3 [. 1]|[1 1] 1 6|5 . [5 4]|[3 2] 1 3|[6, 6,] 5, [1 2]|[3 4] 3 2|1 . 1|[1 1] 1 6|5 3 [. 1]|[1 1] 1 6|5 . [5 4]|[3 2] 1 3|[6, 6,] 5, [1 2]|[3 4] 3 2|1 . .",
    ch: "-|C C F|C|C C F|G7|C|F C Am|F C G7|C|C C F|C|C C F|G7|C|F C Am|F C G7|C" }),
  arrange({ name: "Coventry Carol", by: "Lagu Natal Inggris, abad ke-16", bpm: 72, beats: 3, to: 70, styles: ["hold", "hold"], vow: "uiuaiaouieiaeiuiaiaieaeaieaiiaeiaeeuiuae",
    mel: "6, 6, 5,#|6, . 1|7, . 6,|5,# . .|6, 7, 1|2 . 7,|6, . .|. 0 3|2 . 1|7, . 1|7, . 6,|5,# . .|6, 5,# 6,|2 . 7,|1# . .|. . 0",
    ch: "Am|Am|Dm|E7|Am|Dm Dm E7|Am|Am Am C|G G Am|E7 E7 Am|Dm|E7|Am E F|Dm Dm E7|A|A" }),
  arrange({ name: "Here We Come A-wassailing", by: "Lagu Natal Inggris", bpm: 100, to: 64, styles: ["oom", "hold"], vow: "eeieaaeiaieaeaoaaeiaoaoeaoaeoeaoaioooeeoaeaeooeeaiaoeooaaaooeaaeiaoeeooaoo",
    mel: "[1 . 2] [3 . 2] [1 . 2] [3 . 2]|[1 . 5] [5 . 5] 5 .|[6 . 6] [5 . 3] 5 [4 . 3]|2 1 2 3|4 . 3 4|5 . 1' 6|5 . 3 4|5 5 1' 6|5 . 3 4|5 . 6 3|4 2 1 7,|1 [. 2] 3 1|4 . 3 4|5 . 6 3|4 2 1 7,|1 . 0 0",
    ch: "C|C G7 C C|F C G7 G7|Dm|G7|C F|C G7|C F|C G7|C A7|Dm G7|C|Dm G7|C A7|Dm G7|C" }),
  arrange({ name: "Tarantella napoletana", by: "Lagu rakyat Napoli", bpm: 132, beats: 2, to: 67, styles: ["oom", "kron"], vow: "",
    mel: "0 [6 . 6]|[3 . 3] [6 . 6]|3 [. . 3]|4 [. 5 4]|[4 . 3] [3 4 3]|[3 . 2] [2 3 2]|[2 . 1] [1 2 1]|[7, . 7,] [1 . 7,]|[6, . 0] [6, . 7,]|[1 7, 1] [2 1 7,]|[1 7, 1] [2 1 7,]|[1 7, 6,] [5,# 6, 7,]|[6, . 0] [6, . 7,]|[1 7, 1] [2 1 2]|[3 2 3] [4 3 2]|[1 7, 6,] [5,# 6, 7,]|[6, . 0] [6 . 6]|[3 . 3] [6 . 6]|3 [. . 3]|4 [. 5 4]|[4 . 3] [3 4 3]|[3 . 2] [2 3 2]|[2 . 1] [1 2 1]|[7, . 7,] [1 . 7,]|[6, . 0] [5, 6, 7,]|[1 7, 1] [3 1 3]|5 [. 6 5]|[5 . 4] [4 5 4]|[4 . 3] [5, 6, 7,]|[1 7, 1] [3 1 3]|5 [. 4# 5]|[7 6 5] [4 3 2]|[1 . 0] [6 . 6]|[3 . 3] [6 . 6]|3 [. . 3]|4 [. 5 4]|[4 . 3] [3 4 3]|[3 . 2] [2 3 2]|[2 . 1] [1 2 1]|[7, . 7,] [1 . 7,]|[6, . 0] [3 . 4]|[5 . 5] [6 . 5]|[4 . 3] [2 . 3]|[4 . 4] [5 . 4]|[3 . 2] [1 . 3]|[5 . 5] [6 . 5]|[4 . 3] [2 . 3]|[4 . 4] [3 . 2]|[1 . 0] [6 . 6]|[3 . 3] [6 . 6]|3 [. . 3]|4 [. 5 4]|[4 . 3] [3 4 3]|[3 . 2] [2 3 2]|[2 . 1] [1 2 1]|[7, . 7,] [1 . 7,]|[6, . 0] 0",
    ch: "-|Am|Am|Dm|Am|E7|Am|E7|Am|Am Dm|Am Dm|Am E7|Am|Am Dm|Am Dm|Am E7|Am|Am|Am|Dm|Am|E7|Am|E7|Am G7|C|C|G7|C G7|C|C|G7|C|Am|Am|Dm|Am|E7|Am|E7|Am|C|G7|G7|C|A7|Dm|G7|C|Am|Am|Dm|Am|E7|Am|E7|Am" }),
  arrange({ name: "Singin' in the Rain", by: "Nacio Herb Brown, film 1929, bebas hak cipta di AS", bpm: 120, to: 69, styles: ["oom", "hold"], vow: "aioaaeaiaoaieaaeeiaieaoiaaieaieaeaoaaeiaieaeoioaaeiaeeieeaieaieaioeoaoaioaieaioaeiaeaaaioaioiaiea",
    mel: "0 0 0 5,|5 . [. . . 3] [2 . . 1]|6, . . 5,|1 . [. . . 1] [2 . . 3]|5 . . [5, . . 6,]|1 . [. . . 2] 3|5 . 3 5|5 . [. . . 3] 2|6, . . 5,|5 . [. . . 3] 2|6, . . 5,|5 . 3 [. 2]|6, . . 5,|5 . [. . . 3] 6,|7, . [. . . 3] 6,|1 . [. . . 6,] 1|6, . . [5, . . 6,]|1 . [. . . 2] 3|5 . . [5, . . 6,]|1 . [. . . 2] 3|5 . . 5,|1 . [. . . 2] 3|5 . 3 5|5 . [. . . 3] 2|6, . . 5,|5 . 3 [. 2]|6, . . [5, 5,]|5 . [. . . 3] 2|6, . . 5,|[5 5] . . 5,|[7, 7,] [. 3] . 5,|1 . . .|. . . .",
    ch: "-|C|Am|C|C|C|C|G|Dm|G7|C|G7|Dm C|G7|G7|C|C|C|C|C|C|F|C|G|Dm|G7|Dm|G7|Dm|G7|G7|C|C" }),
  arrange({ name: "Tiptoe Through the Tulips", by: "Joe Burke, film Gold Diggers of Broadway, 1929", bpm: 132, to: 65, styles: ["oom", "kron"], vow: "ioeoeiooeiaoiaeeieaeiaeioeoeeuieiieiioeoeiooeiaoieiooeiaeieiaeiaeoeoeaoeeieiieeeaoeiaeiaeioeoeeuieiiei",
    mel: "3 3 0 [6 . . 5]|4 4 0 [7 . . 6]|5 5 0 [1' . . 7]|6 1' 1 4|3 3 0 [6 . . 5]|4 2 . 3|1 . . .|. 0 0 0|3 3 0 [6 . . 5]|4 4 0 [7 . . 6]|5 5 0 [1' . . 7]|6 1' 1 4|3 3 0 [6 . . 5]|4 2 . 3|1 . . .|0 0 1' .|2 . . .|. . 1' .|7 6 7 6|. . 7 .|7, . . .|. . 7 .|6 5 6 5|. 6 3 2|3 3 0 [6 . . 5]|4 4 0 [7 . . 6]|5 5 0 [1' . . 7]|6 1' 1 4|3 3 0 [6 . . 5]|4 2 0 3|1 . . .|. . 0 0",
    ch: "C A7|F G7|C E7|F Fm|C A7|F G7|C A7|Dm G7|C A7|F G7|C E7|F Fm|C A7|F G7|C|C|Dm7|Dm7|Em|A7|D7|D7|G7|G7|C A7|F G7|C E7|F Fm|C A7|F G7|C|C" }),
  arrange({ name: "The Entertainer", by: "Scott Joplin, 1902, film The Sting", bpm: 92, beats: 2, to: 70, styles: ["oom", "oom"], vow: "",
    mel: "0 [0 0 2, 2,#]|[3, 1 . 3,] [1 . 3, 1]|. [. 1 2 2#]|[3 1 2 3] [. 7, 2 .]|1 [. . 2, 2,#]|[3, 1 . 3,] [1 . 3, 1]|. [. . 6, 5,]|[4,# 6, 1 3] [. 2 1 6,]|2 [. . 2, 2,#]|[3, 1 . 3,] [1 . 3, 1]|. [. 1 2 2#]|[3 1 2 3] [. 7, 2 .]|1 [. . 1 2]|[3 1 2 3] [. 1 2 1]|[3 1 2 3] [. 1 2 1]|[3 1 2 3] [. 7, 2 .]|1 [. 3 4 4#]|[5 . 6 5] [. 3 4 4#]|[5 . 6 5] [. 3 1 5,]|[6, 7, 1 2] [3 2 1 2]|[5, 3 4 5] [6 5 3 4]|[5 . 6 5] [. 3 4 4#]|[5 . 6 5] [. 5 6 6#]|[7 7 . 7] [. 6 4# 2]|5 [. 3 4 4#]|[5 . 6 5] [. 3 4 4#]|[5 . 6 5] [. 3 1 5,]|[6, 7, 1 2] [3 2 1 2]|1 [. 5, 4,# 5,]|[1 . 6, 1] [. 6, 1 6,]|[5, 1 3 5] [. 3 1 5,]|[6, 1] [3 2 . 1]|. [. . 2, 2,#]|[3, 1 . 3,] [1 . 3, 1]|. [. 1 2 2#]|[3 1 2 3] [. 7, 2 .]|1 [. . 2, 2,#]|[3, 1 . 3,] [1 . 3, 1]|. [. . 6, 5,]|[4,# 6, 1 3] [. 2 1 6,]|2 [. . 2, 2,#]|[3, 1 . 3,] [1 . 3, 1]|. [. 1 2 2#]|[3 1 2 3] [. 7, 2 .]|1 [. . 1 2]|[3 1 2 3] [. 1 2 1]|[3 1 2 3] [. 1 2 1]|[3 1 2 3] [. 7, 2 .]|1 .",
    ch: "-|C|C|C G7|C|C|C|D7|G7|C|C|C G7|C C7|F|D7|C G7|C|C|C|F G7|C|C|C|D7|G7|C|C|F G7|C A7|F|C|F G7|C|C|C|C G7|C|C|C|D7|G7|C|C|C G7|C C7|F|D7|C G7|C" }),
  arrange({ name: "Gymnopédie No. 1", by: "Erik Satie, 1888", bpm: 72, beats: 3, to: 60, styles: ["hold", "hold"], vow: "",
    mel: "0 3' 5'|4' 3' 7|6 7 1'|5 . .|3 . .|. . .|. . .|. . .|0 3' 5'|4' 3' 7|6 7 1'|5 . .|7 . .|3' . .|2 . .|. . .|. . .|5 6 6#|2' 1' 6|1' 6# 6|1' . .|. . 1'|2' 2'# 4'|5' 6# 1'|2' 1' 6|1' . .|. . 1'|4' . .|3' . .|6 5 6|7 1' 2'|7 1' 2'|3 . 4|6# . .|1' . .|. . .",
    ch: "F|C|F|C|F|C|F|C|F|C|F|C|Em|Am|Dm|Dm7|Cm|Gm|Dm|Dm|Gm7|C7|Cm7|Gm7|Dm|Gm7|C7|Dm|Em|Am|G|Em|Dm7|Gm7|C|C" }),
  arrange({ name: "Aloha ʻOe", by: "Liliʻuokalani, 1878", bpm: 84, to: 70, styles: ["hold", "arp"], vow: "aoaeaoaeaoeaoeaeaaaeaoaeaaoaeaoeaoeaaoaeaoaoaeaoeaeaoeaoeaaoaeaoeaoaeaoaoa",
    mel: "0 0 0 [5, 1]|3 [3 2] [1 7,] [1 6,]|5, . 0 3|2 [. 1#] [2 2] [4 3]|2 . 0 [5, 1]|3 [. 2] [1 7,] [1 6,]|5, . 0 [5, 5,]|6, [2 1] [7, 3] [2 7,]|1 . [0 1] [1 7,]|6, 1 [4 6,] [6, 6,]|5, 1 3 [1 1]|[7, 7,] [7, 1] [2 1#] [2 4]|3 . 1 [0 7,]|6, 1 4 [. 6,]|[5, 5,] [1 1] 3 [. 1]|7, [. 1] [3 2] [. 7,]|1 . 0 0",
    ch: "-|C F|C|G|G|C F|C|F G|C|F|C|G|C|F|C|G|C" }),
  arrange({ name: "Skye Boat Song", by: "Lagu rakyat Skotlandia", bpm: 88, beats: 3, to: 69, styles: ["hold", "arp"], vow: "eoeiaieaoaiiaeaoeaeaaeoeiaieaoaiiaeaoeaeoaoaeaeaioeaeeoaoeioaeoeiaieaoaiiaeaoeaeo",
    mel: "5, [. 6,] 5,|1 . .|2 [. 3] 2|5 . .|3 [. 2] 3|6, . 6,|5, . .|. . .|5, [. 6,] 5,|1 . .|2 [. 3] 2|5 . .|3 [. 2] 3|6, . 7,|1 . .|. . .|3 [. 1] 3|3 . .|2 [. 6,] 2|2 . .|1 [. 6,] 1|1 [. 2] 1|6, . .|. . .|5, [. 6,] 5,|1 . .|2 [. 3] 2|5 . .|3 [. 2] 3|6, . 7,|1 . .|. . .",
    ch: "C|C|Dm|G|C|F|C|C|C|C|Dm|G|C|G7|C|C|Am|Am|Dm|Dm|Am|F|Am|Am|C|C|Dm|G|C|G7|C|C" }),
  arrange({ name: "Pōkarekare Ana", by: "Lagu rakyat Māori, Selandia Baru", bpm: 84, to: 70, styles: ["hold", "arp"], vow: "oaeaeaaeaeaoeaeaaaaioaeoaeoeaeaaeaoiaaeaeaeoaiaoeaoeoaeaoaaa",
    mel: "0 5, [3 3] [2 2]|1 . 3 .|. 5, [1 1] [7, 7,]|6, . 2 .|. [6, 6,] [2 2] [1 1]|7, . 2 .|. [5, 5,] [6, 6,] [7, 7,]|1 . . .|. 1 2 3|4 . . .|4 6, 1 4|3 . . .|. 1 [1 . 2] [. 3 .]|2 . . .|[. 7,] [7, 7,] 6, 5,|1 . . .|. 0 0 0",
    ch: "-|C|C|F|Dm|G|G7|C F|C G7|F|F|C|C|Dm|G7|C F|C" }),
  arrange({ name: "Pomp and Circumstance", by: "Edward Elgar, 1901", bpm: 108, beats: 2, to: 61, styles: ["hold", "oom"], vow: "",
    mel: "1' .|[7 1'] 2'|6 .|5 .|4 .|[3 4] 5|2 .|. .|3 .|[4# 5] [. 6]|2' .|5 .|1' .|[1' 7] [. 6]|5 .|. .|1' .|[7 1'] 2'|6 .|5 .|4 .|[3 4] 5|2 .|. .|3 .|[4# 5] [. 6]|2' .|5 .|4' .|[4' 3'] [. 2']|3' .|. .|6 .|[7 1'] [. 2']|5 .|1' .|1' .|. .|4' 3'|. 2'|1' .|. .",
    ch: "C|G7|C|C|F|C|Dm|G|C|D7|G|Em|Am7|D|G|G7|C|G7|C|C|F|C|Dm|G|C|D7|G|Em|F|G7|C|Em|F|G7|C|Am|Dm|Dm|G7|G7|C|C" }),
  arrange({ name: "Simple Gifts", by: "Joseph Brackett, 1848", bpm: 104, to: 69, styles: ["hold", "oom"], vow: "iaieieeaeiaeaioeaeaaeaeioaiaaeaieeieieaeeieiaeeaeiaiaeaeaoaieoeaiaeiieaeieaeiaiaaieaiaea",
    mel: "0 0 5, 5,|1 [1 2] [3 1] [3 4]|5 [5 5] 3 [2 1]|2 2 2 2|[2 3] [2 7,] 5, 5,|[1 7,] [1 2] 3 [2 2]|3 4 5 [. 5]|2 [2 3] 2 [1 1]|2 [1 7,] 1 .|5 . 3 [. 2]|[3 4] [3 2] 1 [. 2]|3 [3 4] 5 3|2 [2 3] 2 [. 5,]|1 . 1 [. 2]|3 [3 4] 5 [5 5]|2 2 3 [3 2]|1 1 1 .",
    ch: "-|C|C|G|G|C|C|G|G C|C|C|C|G|C|C|G|C" }),
  arrange({ name: "The Man on the Flying Trapeze", by: "Lagu populer Inggris, 1867", bpm: 152, beats: 3, to: 71, styles: ["oom", "oom"], vow: "eaeaoeoiaaaeaeiaaeoeoeaeaoeaoiaaaeaeiaaeoeoeoeaoeoeaoeoeaoeaoeoeaoeaoeoeiaeoaeaeaoeoiaaaeaeiaaeoeoeaeaoeaoiaaaeaeiaaeoe",
    mel: "5, 1 2|3 3 [. 3]|4 6, 6,|2 . .|5, 7, 1|2 3 2|2 1 6,|5, . .|5, 1 2|3 3 [. 3]|4 6, 6,|2 . 5|5 . [7, 1]|2 3 2|1 . .|. . [6, 7,]|1 7, 6,|1 7, 6,|5,# 3 .|. . [6, 7,]|1 7, 6,|1 7, 6,|3, . .|. . [6, 7,]|1 7, 6,|1 7, 6,|5,# 3 3|3 . [3 3]|3 3 3|3 3 3|3 . .|5, . 5,|5, 1 2|3 3 [. 3]|4 6, 6,|2 . 5,|5, 7, 1|2 3 2|2 1 [. 6,]|5, . [0 5,]|5, 1 2|3 3 [. 3]|4 6, 6,|2 . [5 5]|5 . [7, 1]|2 3 2|1 . .|. 0 0",
    ch: "C|C|F|Dm|G7|G7|C|C|C|C|F|Dm|G7|G7|C|C|Am|Am|E7|E7|Am|Am|E7|E7|Am|Am|E7|E7|Am|A7|D7|D7|C|C|F|Dm|G7|G7|C|C|C|C|F|Dm|G7|G7|C|C" }),
  arrange({ name: "The Star of the County Down", by: "Lagu rakyat Irlandia", bpm: 120, to: 71, styles: ["hold", "oom"], vow: "eaoaeaeaioeoaoeaoaeoaeioaeaoaeoaeaoaeaioeoaoeaoaeoaeioaeaoaeoaeaoaeaioeo",
    mel: "0 0 0 [3, 5,]|6, 6, 6, [5, 6,]|1 1 2 [1 2]|3 [2 1] 6, 3,|5, . . [3, 5,]|6, 6, 6, [5, 6,]|1 1 2 [1 2]|3 [2 1] 6, 5,|6, . . [3 4]|5 3 3 [2 1]|2 2 2 [1 2]|3 [2 1] 6, 6,|5, . . [3, 5,]|6, 6, 6, [5, 6,]|1 1 2 [1 2]|3 [2 1] 6, 5,|6, . . 0",
    ch: "-|Am F|C G|Am|Em|Am F|C G|Am G|Am|C|G|Am|Em|Am F|C G|Am G|Am" }),
  arrange({ name: "The Rising of the Moon", by: "Lagu rakyat Irlandia", bpm: 100, to: 67, styles: ["hold", "oom"], vow: "oeeaeiaeoeaeaoeaieoeeaeiaeoeaeaoeaieoeeaeiaeoeaeaoeaieoeeaeiaeoeaeaoeaieoeeaeiaeoeaeao",
    mel: "6, [. 7,] 1 2|3 6 [5 3] .|1 1 7, 7,|6, 6, 5, .|6, [. 7,] 1 2|3 6 [5 3] .|1 [. 3] 3 2|7, [. 6,] 6, .|3 6 6 [5 6]|7 6 [5 3] .|6 6 [5 3] .|5 6 5 .|6, [. 7,] 1 2|3 6 [5 3] .|1 [. 3] 3 2|7, [. 6,] 6, .",
    ch: "Am|Am C|Am G|F Em|Am|Am C|Am Em|G Am|Am|G Em|Am C|F Em|Am|Am C|Am Em|G Am" }),
  arrange({ name: "Down by the Salley Gardens", by: "Lagu rakyat Irlandia", bpm: 84, to: 63, styles: ["hold", "arp"], vow: "aieaeaeeoeaieaiaeaaaoaieaeaoeaeeoeaieaiaeaaaoaieaeaoeaeeoeaie",
    mel: "0 0 0 [1 2]|3 [2 1] 2 [3 5]|6 . 5 [1' 5]|6 [5 3] 2 [. 1]|1 . 0 [1 2]|3 [2 1] 2 [3 5]|6 . 5 [1' 5]|6 [5 3] 2 [. 1]|1 . 0 5|1' [7 5] 6 1'|7 [. 6] 5 [3 5]|6 [5 3] [5 6] [1' 2']|1' . . [1 2]|3 [2 1] 2 [3 5]|6 . 5 [1' 5]|6 [5 3] 2 [. 1]|1 . 0 0",
    ch: "-|C G|F C|F G7|C|C G|F C|F G7|C|C Am|G Em|F G7|C|C G|F C|F G7|C" }),
  arrange({ name: "I'll Take You Home Again, Kathleen", by: "Thomas Westendorf, 1875", bpm: 88, to: 67, styles: ["hold", "oom"], vow: "aeaoeoaiaoaeioeoeeaeaieaeoaeaeieeaiaeaiaeoeaeoeoeaeiaeaoeaieeaeaoeoaiaoaeioeoeeaeaieaeiaeoeaeaeie",
    mel: "0 0 0 [0 5,]|3 [. 3] [4 2] [6 4#]|5 . 0 [0 3]|3 [. 2] [1# 2] [4 3]|1 . 0 [0 5,]|3 [. 3] [4 2] [6 4#]|5 . 0 [0 3]|2 [. 4#] [6 4] [3 2]|5 . 0 5|6 5 [4 3] [4 4#]|5 . 0 5|7 [. 6] [5 4] [2 4]|3 . 0 3|3 [. 6] [3 3] [4 4]|3 . 0 3|2 [. 2] [3 2] [3 4#]|5 . 4 [0 5,]|3 [. 3] [4 2] [6 4#]|5 . 0 [0 3]|3 [. 2] [1# 2] [4 3]|1 . 0 [0 5,]|5 [. 3] [2 2] [6, 1]|6 . 7 6|5 [. 3] [2 3] [4 7,]|1 . . 0",
    ch: "-|C Dm G7 G7|C|C G7 F F|C|C Dm G7 G7|C|D7|G|F|C|G7|C|Am|Am|D|G7|C Dm G7 G7|C|C G7 F F|C|C7 C7 F F|D7|C Dm G7 G7|C" }),
  arrange({ name: "The Minstrel Boy", by: "Lagu rakyat Irlandia", bpm: 92, beats: 2, to: 66, styles: ["hold", "oom"], vow: "eieaoeoieaeieaoeaieoeieaoeoieaeieaoeaieoeaoeaiaeoeaeaoeiaeieaoeoieaeieaoeaieo",
    mel: "0 [0 5,]|1 [. 2]|[4 3] [2 1]|3 5|1' [7 1']|6 5|[3 . . 4] [5 3]|2 .|1 [. 5,]|1 [. 2]|[4 3] [2 1]|3 5|1' [7 1']|6 5|[3 . . 4] [5 3]|2 .|1 .|1' 7|6 [7 1']|7 [. 6]|5 [. 5]|6 [. 3]|3 [. 3]|6 7|1' [3 2]|1 [. 2]|[4 3] [2 1]|3 5|1' [7 1']|6 5|[3 . . 4] [5 3]|2 .|1 .",
    ch: "-|C|C|C|C|F|C|G7|C|C|C|C|C|F|C|G7|C|Am|Am|G|G|Am|Am|F G7|C|C|C|C|C|F|C|G7|C" }),
  arrange({ name: "Afton Water", by: "Lagu rakyat Skotlandia", bpm: 80, beats: 3, to: 67, styles: ["hold", "arp"], vow: "oaeaeaeoaeaeoaeaoaeoaeaeoaoaeaeaoeoaeaeaoeaoeaeoaeaeaoeoaeae",
    mel: "0 0 5,|1 3 [2 1]|[1 3] 4 [3 2]|1 3 [2 1]|7, . 5,|1 3 [2 1]|[2 3] 5 [1' 6]|5 [4 3] [2 3]|1 . [5 6]|6# [1' 6#] [6 5]|5 6 1'|1' 3 [2 1]|1 7, 5,|1 3 [2 1]|[2 3] 5 [1' 6]|5 [4 3] [2 3]|1 . 0",
    ch: "-|C|F|C|G7|C|F|G7|C|C7|F|C|G7|C|F|G7|C" }),
  arrange({ name: "The Lass o' Gowrie", by: "Lagu Skotlandia, sekitar 1788", bpm: 112, to: 70, styles: ["oom", "kron"], vow: "aeaoeaaeiaoaeeaioaaeoeaoeeaoaieaeaoeaieaoaieoaeaoaiaoeaeaoeaieaeaoeaieaeaoeaieao",
    mel: "0 0 0 [5, 4,]|3, 5, 5, [6, 7,]|1 [. 2] 1 7,|6, [. 5,] 6, 1|2 [. 3] 2 [5, 4,]|3, 5, 5, [6, 7,]|1 [. 2] 3 [. 2]|[1 7,] [6, 5,] 1 3|2 . 1 [5, 4,]|3, 5, 5, [6, 7,]|1 [. 2] 1 7,|6, [. 5,] 6, 1|2 [. 3] 2 [5, 4,]|3, 5, 5, [6, 7,]|1 [. 2] 3 [. 2]|[1 7,] [6, 5,] 1 3|2 . 1 4|3 5 1 [. 2]|[3 2] [3 4] 5 [4 3]|4 6 2 [. 3]|[4 3] [4 5] 6 [5 4]|3 5 2 3|1 [. 2] 3 [. 2]|[1 7,] [6, 5,] 1 3|2 . 1 4|3 5 1 [. 2]|[3 2] [3 4] 5 [4 3]|4 6 2 [. 3]|[4 3] [4 5] 6 [5 4]|3 5 2 3|1 [. 2] 3 [. 2]|[1 7,] [6, 5,] 1 3|2 . 1 .",
    ch: "-|C G7|C|F Dm|D7 G|C Em|Am E7|Am C|G7 C|C G7|C|F Dm|D7 G|C Em|Am E7|Am C|G7 C|C|C A7|Dm|Dm G7|C E7|Am E7|Am C|G7 C|C|C A7|Dm|Dm G7|C E7|Am E7|Am C|G7 C" }),
  arrange({ name: "Lochnagar", by: "Lagu rakyat Skotlandia", bpm: 88, beats: 3, to: 63, styles: ["hold", "arp"], vow: "aoaoaeaoeaeaoaoeaoeoaeaoeaeoaaoaoaeaoeaeaoaoeaoeoaeaoeaeoaeaoeaeoeaoaeieaoeaeaoe",
    mel: "0 0 [3 . . 6]|6 5 6|4 [3 2] [1 6,]|5 6 3|4 3 2|1 2 3|4 3 2|3 1 6,|6 . [3 . . 6]|6 5 6|4 [3 2] [1 6,]|5 6 3|4 3 2|1 2 3|4 3 2|3 1 6,|6 . [6 . . 7]|1' 7 1'|2' . [1' . . 2']|3' 1' 6|[6 5] 3 [. 3]|1' 7 1'|2' 1' 2'|3' 1' 6|6 . [1' 2']|3' 1' 3'|2' . [1' 7]|6 5 6|[6 7] 1' [3 2]|1 2 3|6 [. 5] 3|[2 1] 6, 6,|6, . 0",
    ch: "-|Am|F|Am|Dm|C|Dm|Am|Am|Am|F|Am|Dm|C|Dm|Am|Am|C|G|Am|Am|C|G|Am|Am|C|G|Am|Am|C|Am|Dm|Am" })
];
const PERANG = [
  arrange({ name: "It's a Long Way to Tipperary", by: "Jack Judge dan Harry Williams, 1912", bpm: 112, to: 72, styles: ["oom", "kron"], vow: "iaoaoieaiiaoaooiaoaoieaioeeeiiooeiaiiaeeeeuiaooaoieaiuieie",
    mel: "0 0 0 [3, 4,]|5, 5, [. 5,] [6, 7,]|1 3 . [3 2]|1 6, . 1|5, . [. 0] [1 3,]|5, 5, [. 5,] [6, 7,]|1 3 . [1 1#]|2 6, 7, 1|2 . . 0|5, 5, . [6, 7,]|1 3 . 0|4 6, 1 2|3 . [. 0] [1 2]|3 3 [3 1] [2 1]|6, . 5, 1|3 1 . 2|1 . . 0",
    ch: "-|C|C|F|C|C|C A7|D7|G7|C|C|F|E7|C|D7|G7|C" }),
  arrange({ name: "Over There", by: "George M. Cohan, 1917", bpm: 116, to: 69, styles: ["oom", "kron"], vow: "oieoueoueouaioeuoeuoeueeaioaeeiooieiuiiaaoeaooaaoaiaoaauaaeoeeooioeoeoiioeeoeeeeoeeooeeaeaaoieaaoieuuuieieoeaaaaeeoeeooeaeeoeeoioeaeooaiioeoee",
    mel: "[1 2] [3 1] 6, [6, 5,]|6, [6, 5,] 6, .|[2 3] [4 2] 6, [6, 5,#]|6, [6, 5,#] 6, .|6,# 7, 3 2|7, 1 3 .|2 7, 2 3|7, 6, 2 .|[1 2] [3 1] 6, [6, 5,]|6, [6, 5,] 6, .|[2 3] [4 2] 6, [6, 5,#]|6, [6, 5,#] 6, .|6,# 7, 3 2|7, 1 3 [7, 1]|2 2 2 2|2 . [. 0] [3 5,]|1 . [. 0] [3 5,]|1 . [. 0] [3 5,]|1 [3 5,] 1 [3 5,]|1 . [. 0] [2 3]|4 3 [2 5] [. 4]|3 2 [1 3] [. 1]|7, 2 [1 7,] [1 6,]|2 . [. 0] [3 5,]|1 . [. 0] [3 5,]|1 . [. 0] [3 5,]|1 [3 5,] 1 [3 5,]|1 . [. 0] [3 2]|1 . [5, 3] [2 1]|2 . 5, [6, 7,]|1 1 1 [1 1]|[1 7,] [6, 7,] 1 [3 5,]|1 . . 0",
    ch: "C|C Am|Dm|Dm|G7|C|G E7|A7 G7|C|C Am|Dm|Dm|G7|C|D7|G7|C|C|C|C C7|F|C|D7|G7|C|C|C|C|C|G7|C F|G7 C|C" }),
  arrange({ name: "Battle Hymn of the Republic", by: "Melodi William Steffe, sekitar 1856", bpm: 100, to: 60, styles: ["hold", "oom"], vow: "ieaeeoioeoioeoeiaioeiaeeaoaaoeaoeauiioieieioiuiaiooioiaeuaoioiaeuaoioiaeuaiuiaio",
    mel: "0 0 0 [0 5]|[5 5] [5 . . 4] [3 . . 5] [1' . . 2']|[3' . . 3'] [3' . . 2'] 1' [0 0 1' 1']|[6 . . 6] [6 . . 7] [1' . . 1'] [7 . . 6]|[5 . . 6] [5 . . 3] 5 [0 0 5 5]|[5 . . 5] [5 . . 4] [3 . . 5] [1' . . 2']|[3' . . 3'] [3' . . 2'] 1' [0 1']|2' [. . . 2'] 1' 7|1' . 0 0|5 [. 4] [3 . . 5] [1' . . 2']|3' . 1' 0|[6 . . 6] [6 . . 7] [1' . . 1'] [7 . . 6]|5 3 5 .|5 [. 4] [3 . . 5] [1' . . 2']|3' . 1' [0 1']|2' 2' 1' 7|1' . 0 0",
    ch: "-|C|C|F|C|C|C|Dm G7|C|C|C|F|C|C|C|Dm G7|C" }),
  arrange({ name: "The Marines' Hymn", by: "Melodi Jacques Offenbach, 1867", bpm: 116, to: 64, styles: ["oom", "kron"], vow: "oeaooeuaoeooioieiooiaeieaoaaeioioiaeoaoeoooeeaooaeieouieaai",
    mel: "0 0 0 [1 3]|5 5 5 5|5 [. 1'] 5 [3 4]|5 5 [4 2] .|1 . . [1 3]|5 5 5 5|5 [. 1'] 5 [3 4]|5 5 4 2|1 . . [1' 7]|6 4 6 4|5 [. 6] 5 [1' 7]|6 4 [6 1'] .|5 . . [1 3]|5 5 5 5|5 [. 1'] 5 [3 4]|5 5 4 2|1 . . 0",
    ch: "-|C|C|G7|C|C|C|G7|C|F|C|F|C|C|C|G7|C" }),
  arrange({ name: "The Battle Cry of Freedom", by: "George F. Root, 1862", bpm: 108, to: 70, styles: ["oom", "kron"], vow: "eeaioeaoeaioaaoieaeioeoeiaioeiieaeoeaoieaeioeoeuioeeuaouaoieaouieaieaioeaoaioaaoieaeioeo",
    mel: "0 0 0 [1 2]|[3 3] [3 . . 2] 1 [6, . . 7,]|[1 1] [1 . . 7,] 6, .|5, [5, . . 4,] [3, 5,] [1 . . 2]|3 . 2 [1 2]|[3 3] [3 . . 2] 1 [6, . . 7,]|[1 1] [1 . . 7,] 6, .|5, [5, . . 4,] [3, 5,] [1 . . 3]|2 . 1 [0 5]|5 [3 . . 4] [5 6] [. 5]|5 [3 . . 4] 5 .|5 [3 . . 4] [5 6] .|5 [3 . . 1] 2 [1 2]|[3 3] [3 . . 2] 1 6,|[1 1] [1 . . 7,] 6, .|5, [5, . . 4,] [3, 5,] [1 . . 3]|2 . 1 0",
    ch: "-|C Am|Am F|C|C G|C Am|Am F|C|G7 C|C|C|C|Am G7|C Am|Am F|C|G7 C" }),
  arrange({ name: "Colonel Bogey March", by: "Kenneth J. Alford, 1914", bpm: 112, to: 63, styles: ["oom", "drum"], vow: "",
    mel: "[5 . 3 0] 0 [0 3] [4 5]|[3' 0 0 0] [3' 0 0 0] 1' .|[5 . 3 0] 0 [0 3] [4 3]|[5 0 0 0] [5 0 0 0] 4 .|[4 . 2 0] 0 [0 2] [3 4]|[5 . 3 0] 0 [0 3] [4# . . 3]|[2 . 5 0] [0 3] [4# . 2 0] [0 6]|5 . . .|[5 . 3 0] 0 [0 3] [4 5]|[3' 0 0 0] [3' 0 0 0] 1' .|[5 . 3 0] 0 [0 3] [4 3]|[5 0 0 0] [5 0 0 0] 4 .|[4 . 2 0] 0 [0 6] [7 6]|[1' . 5 0] 0 [0 5] [4 3]|[2 6] [. 1] [7, 5] [. 7]|1' . . 0",
    ch: "C|C|C|G7|G7|C D7|D7 G7|G|C|C|C|G7|Dm G7|C|G7|C" }),
  arrange({ name: "Anchors Aweigh", by: "Charles A. Zimmermann, 1906", bpm: 108, to: 62, styles: ["oom", "kron"], vow: "",
    mel: "1 . 3 5|6 [. 3] 6 .|1' . 2' 5|1' . . .|6 . 1' 6|5 6 7 1'|4# 6 2' 1'|7 5 4 2|1 . 3 5|6 [. 3] 6 .|1' . 2' 5|1' . . .|6 . 1' 6|5 6 7 1'|[3' . . 5] [4# 5] [2' . . 5] [4# 5]|1' . 0 0",
    ch: "C|Am|C G|C|F|C|D7|G7|C|Am|C G|C|F|C|C G7|C" }),
  arrange({ name: "The Caissons Go Rolling Along", by: "Edmund L. Gruber, 1908", bpm: 116, to: 63, styles: ["oom", "kron"], vow: "oeioeaaeieuiaaoaoooiaoiaoeeooeaaiaoaoaoooiaoeiiieieiaieioooueoaooeeoooiaaoaoaoooiao",
    mel: "0 0 0 [5 3]|5 [5 3] 5 [5 3]|[5 . . 6] [5 3] 5 [3 4]|[5 4] [. 2] [5 4] [. 2]|1 . . [5 3]|5 [5 3] 5 [5 3]|[5 . . 6] [5 3] 5 [3 4]|[5 4] [. 2] [5 4] [. 2]|1 . . [5 5]|1' 1' 5 [. 5]|[6 . . 7] [1' 6] 5 .|[1' 1'] [. 7] [6 . . 7] [1' 6]|2' . . [5 5]|1' 1' 7 .|[6 . . 7] [1' 6] 5 [3 4]|[5 4] [. 2] [5 4] [. 2]|1 . . 0",
    ch: "-|C|C G7|G7|C|C|C G7|G7|C|C|F C|C D7|G|C G|F G7|G7|C" }),
  arrange({ name: "The British Grenadiers", by: "Lagu mars Inggris, abad ke-18", bpm: 112, to: 68, styles: ["oom", "kron"], vow: "oaoaeaeaooeueoeoaiaeaueaaeuoaeoeeoeoaaoaiaoooooooeiieai",
    mel: "[5, 1] [5, 1] [2 3] [. 2]|[3 4 5 .] [1 . 3 2] [1 7, 1 .] .|[5, 1] [5, 1] [2 3] [. 2]|[3 4 5 .] [1 . 3 2] [1 7, 1 .] .|[3 4 5 .] [. 6 5 .] [4 3] [. 4 5 .]|[1 1] [2 3 4 .] [3 2] .|[5, 1] [5, 1] [2 3] [. 2]|[3 4 5 .] [1 . 3 2] [1 7, 1 .] [. 0]",
    ch: "C G7|C|C G7|C|F C|C G|C G7|C" }),
  arrange({ name: "When Johnny Comes Marching Home", by: "Patrick Gilmore, 1863", bpm: 104, beats: 2, to: 72, styles: ["oom", "kron"], vow: "eoioaioaauauaeiiaeieoeuauaeeieaeoioeaieiauoaeaeaeoioaio",
    mel: "0 [0 0 6,]|[3, 6, 6,] [6, . 7,]|[1 . 7,] [1 . 6,]|5, [. . 3,]|5, [. . 3,]|[3, 6, 6,] [6, . 7,]|[1 . 7,] [1 . 2]|3 [. . 1]|3 [. 7, 2]|[3 . 3] [3 2 1]|[2 . 2] [2 . 7,]|[1 . 1] [1 7, 6,]|[7, . 7,] [7, 1 2]|3 2|1 7,|[3, 6, 6,] [6, . 5,#]|6, .",
    ch: "-|Am|Am|C|G|Am|Am|C|E7|Am|G|Am|E7|Am G|Am E7|Am E7|Am" }),
  arrange({ name: "Marching Through Georgia", by: "Henry Clay Work, 1865", bpm: 120, to: 70, styles: ["oom", "kron"], vow: "ieooueoeiaoeoiiiaiiaiaeoaoiiaeuoiiiioaoieeaioeiuauaeieuieuauaeaaaoeoeaeouoaaaoeeieeaioei",
    mel: "[3 . . 2] [1 2] [3 5,] [5, 5,]|[6, . . 7,] [1 2] 1 .|[3, . . 4,] [5, 5,] [6, 5,] [6, 1]|[2 . . 1] [2 3] 2 .|[1 . . 1] [2 3] [4 6,] [6, 6,]|[5, 1 . .] [1 . . 2] 3 .|2 [2 . . 2] [2 2] 2|1 . 1 [0 3]|5 [. 3] 5 [. 3]|[1 . . 1] [1 6,] 1 [. 3]|5 [. 3] 5 [. 3]|[2 . . 2] [2 7,] 2 .|[1 1] [2 3] [4 6,] [6, 6,]|[5, 1 . .] [1 . . 2] 3 .|2 [2 . . 2] [2 2] 2|1 . 1 0",
    ch: "C|F C|C G7|G7|C F|C|G7|C|C|F C|C|G7|C F|C|G7|C" }),
  arrange({ name: "Ich hatt' einen Kameraden", by: "Friedrich Silcher, 1825", bpm: 80, to: 69, styles: ["hold", "oom"], vow: "iaeeaeaeeeeeiuiioeuueeeiaeeeeieeiuiieeiui",
    mel: "0 0 0 5,|1 3 3 2|1 . 5, [1 2]|3 5 5 4|3 . 0 [1 2]|3 3 3 2|3 [. 4] 5 [4 3]|2 2 2 1|2 [. 3] 4 5|3 3 2 [2 3]|1 . 2 .|3 5 2 [2 3]|1 . 0 0",
    ch: "-|C|C|C G7|C|C|C|G7|G7|C G7|F G7|C G7|C" }),
  arrange({ name: "Na sopkakh Manchzhurii", by: "Ilya Shatrov, 1906", bpm: 126, beats: 3, to: 66, styles: ["hold", "oom"], vow: "",
    mel: "0 [6, 7,] [1 2]|3 . .|. 1 2|3 . .|. . .|2 3 5#|1' . 7|6 . .|. . .|3 6 1'|5# . 6|7 6 4|7 . 6|3 6 7|1' . 7|6 . .|6 [3 2#] [3 4]|3 [. 7,] 7,|0 1 2|3 . .|. [5 4#] [5 6]|5 [. 2] 2|0 3 4|5 . .|. 5 5#|6 [. 3] 3|[3 4 3] 2# 3|5 . 4|. 1 2|3 2 1|7, . 1|6, . .|. 0 0",
    ch: "-|Am|Am|E7|E7|E7|E7|Am|Am|Am|E7|Dm|Dm|Am|E7|Am|Am|E7|E7|Am|Am|G7|G7|C|E7|Am|Am|Dm|Dm|Am|E7|Am|Am" }),
  arrange({ name: "Preobrazhensky marsh", by: "Mars resimen garda Rusia, abad ke-18", bpm: 120, to: 68, styles: ["oom", "drum"], vow: "",
    mel: "0 0 0 [0 5,]|1 [. 5,] 1 2|3 [. 1] 3 4|5 3 4 2|1 [1 . . 1] 1 [. 5,]|1 [. 5,] 1 2|3 [. 1] 3 4|5 3 4 2|1 [1 . . 1] 1 0|2 . [2 1] [2 3]|4 [4 . . 3] 2 .|3 . [3 2] [3 4]|5 [5 . . 4] 3 .|6 [6 . . 5] [4 . . 5] [6 . . 4]|5 [5 . . 4] [3 . . 4] [5 . . 3]|5 [6 . . 5] [4 . . 4] [3 . . 3]|2 [5 . . 5] 5 [. 5,]|1 [. 5,] 1 2|3 [. 1] 3 4|5 3 4 2|1 [1 . . 1] 1 0",
    ch: "-|C|C|G7|C|C|C|G7|C|G7|F G7|C G7|C|F|C|D7 G7|G|C|C|G7|C" }),
  arrange({ name: "Marche slave", by: "Pyotr Ilyich Tchaikovsky, 1876", bpm: 96, to: 70, styles: ["hold", "oom"], vow: "",
    mel: "3 . 2# [1 7,]|6, . . [7, 1]|[3 3] 3 2# [1 7,]|6, . . .|7, 2 1 7,|[6, 5,#] [6, 7,] 1 6,|[3 3] 2# 1 [7, 6,]|7, . . .|3 . 2# [1 7,]|6, . . [7, 1]|[3 3] 3 2# [1 7,]|6, . . .|7, 2 1 7,|[6, 5,#] [6, 7,] 1 6,|[3 3] 2# 1 [7, 6,]|6, . . .",
    ch: "Am F7|Am|Am F7|Am|E7|Am|Am E7|E7|Am F7|Am|Am F7|Am|E7|Am|Am E7|Am" }),
  arrange({ name: "So Long, Mother", by: "Egbert Van Alstyne, 1917", bpm: 108, to: 63, styles: ["oom", "kron"], vow: "",
    mel: "5 [3 4] [5 1'] [5 3]|4 3 4 .|4 [2 3] [4 5] [6 7]|5 4# 5 .|6 [5# 6] 1' [7 6]|[5 6] [. 5] 3 .|3 [2 1] 3 [2 1]|5 . . .|5 [3 4] [5 1'] [5 3]|4 3 4 .|4 [2 3] [4 5] [6 7]|5 4# 5 [4# 5]|6 [5# 6] 7 [6 7]|1' [7 1'] 2' [1' 6]|[5 6] [1' 6] 1' 2'|1' . [. 0] 0",
    ch: "C|G7|G7|C|F G7|C|D7|G G7|C|G7|G7|C|F E7|Am D7|C D7|C" }),
  arrange({ name: "1812 Overture", by: "Pyotr Ilyich Tchaikovsky, 1880", bpm: 66, beats: 3, to: 67, styles: ["hold", "hold"], vow: "",
    mel: "0 0 [1 1]|2 3 [1 1]|[2 3] [4 4] 4|. . .|[3 3] [3 3] 3|. 3 3|2 [. 2] [2 2]|3 . 1|2 3 1|[2 3] [4 4] [4 4]|[4 4] [4 4] [4 4]|[4 4] [4 3] 4|. . .|[3 3] [3 3] [3 3]|2 [. 2] 3|. . [1 1]|2 3 [1 1]|[2 3] 4 .|. . [. 3]|3 . [3 3]|2 . 2|3 . .",
    ch: "-|C|F|F|C|C|G|C|C|F|F|F|F|C|G7 C|C|C|F|F|C|G|C" })
];
// Categories of the song list besides Indonesia: name on the chip, heading in the list, and every song in it by title
const KINDS = [
  ["Anak-anak", "Lagu anak-anak", ["Alle meine Entchen", "Alouette", "Au clair de la lune", "Frère Jacques", "Fuchs, du hast die Gans gestohlen", "Hänschen klein", "Happy Birthday to You", "Hot Cross Buns", "Itsy Bitsy Spider", "Kuckuck, Kuckuck", "London Bridge Is Falling Down", "Mary Had a Little Lamb", "Old MacDonald Had a Farm", "Pop Goes the Weasel", "Row, Row, Row Your Boat", "Sur le pont d'Avignon", "The Farmer in the Dell", "This Old Man", "Three Blind Mice", "Twinkle, Twinkle, Little Star"]],
  ["Dunia", "Lagu rakyat dunia", ["Ach, du lieber Augustin", "Auld Lang Syne", "Go Tell Aunt Rhody", "Greensleeves", "Home on the Range", "Il carnevale di Venezia", "Korobeiniki", "La Cucaracha", "Mo Li Hua", "My Bonnie Lies over the Ocean", "O wie wohl ist mir am Abend", "On Top of Old Smoky", "Sakura Sakura", "Skip to My Lou", "What Shall We Do with the Drunken Sailor", "Yankee Doodle", "Afton Water", "Arirang", "Danny Boy", "Down by the Salley Gardens", "Hevenu Shalom Aleichem", "La raspa", "Lochnagar", "Pōkarekare Ana", "Skye Boat Song", "Sōran bushi", "Takeda no komoriuta", "Tarantella napoletana", "The Lass o' Gowrie", "The Rising of the Moon", "The Star of the County Down", "Troika", "Waltzing Matilda", "Oh My Darling, Clementine"]],
  ["Rohani", "Lagu Natal dan rohani", ["Amazing Grace", "Good King Wenceslas", "Jesus bleibet meine Freude", "Jesus Loves Me", "Jingle Bells", "Joy to the World", "Les Anges dans nos campagnes", "Michael, Row the Boat Ashore", "Nos Galan", "O Tannenbaum", "Old Hundredth", "Stille Nacht", "We Wish You a Merry Christmas", "When the Saints Go Marching In", "Shchedryk", "Coventry Carol", "Ding Dong Merrily on High", "Go Tell It on the Mountain", "God Rest Ye Merry, Gentlemen", "Hark! The Herald Angels Sing", "Here We Come A-wassailing", "Il est né, le divin Enfant", "In the Sweet By and By", "O Come, All Ye Faithful", "Simple Gifts", "The First Noel", "The Holly and the Ivy", "We Three Kings"]],
  ["Klasik", "Musik klasik", ["An der schönen blauen Donau", "Eine kleine Nachtmusik", "Für Elise", "Galop infernal", "I Dovregubbens hall", "Kanon in D", "La primavera", "Largo", "Menuett in G", "Morgenstemning", "Ode an die Freude", "Rondo alla Turca", "Sinfonie Nr. 40", "Surprise Symphony", "Swan Lake", "Treulich geführt", "Wiegenlied", "Gymnopédie No. 1", "Pomp and Circumstance", "Sobre las olas"]],
  ["Pop & Film", "Pop lama dan lagu film", ["After the Ball", "Aura Lee", "By the Light of the Silvery Moon", "Camptown Races", "Daisy Bell", "Oh! Susanna", "Old Folks at Home", "Ciribiribin", "Core 'ngrato", "Dorogoi dlinnoyu", "Dve gitary", "El Choclo", "Funiculì, funiculà", "Gondora no uta", "I'll Take You Home Again, Kathleen", "In the Good Old Summer Time", "Kalinka", "Kōjō no tsuki", "La Cumparsita", "Let Me Call You Sweetheart", "Let the Rest of the World Go By", "Look for the Silver Lining", "Marechiare", "My Wild Irish Rose", "Ochi chyornye", "Peg o' My Heart", "Santa Lucia", "Singin' in the Rain", "Somebody Loves Me", "Strike Up the Band", "Take Me Out to the Ball Game", "Tea for Two", "The Band Played On", "The Entertainer", "The Man on the Flying Trapeze", "The Sidewalks of New York", "Tiptoe Through the Tulips", "Torna a Surriento", "When Irish Eyes Are Smiling", "Aloha ʻOe"]],
  ["Perang & Mars", "Lagu perang dan mars", ["The Minstrel Boy", "How Ya Gonna Keep 'Em Down on the Farm?", "It's a Long Way to Tipperary", "Over There", "Battle Hymn of the Republic", "The Marines' Hymn", "The Battle Cry of Freedom", "Colonel Bogey March", "Anchors Aweigh", "The Caissons Go Rolling Along", "The British Grenadiers", "When Johnny Comes Marching Home", "Marching Through Georgia", "Ich hatt' einen Kameraden", "Na sopkakh Manchzhurii", "Preobrazhensky marsh", "Marche slave", "So Long, Mother", "1812 Overture"]]
];
// bar length and the beats before the first bar line, for the songs written out by hand
for (const [n, m] of Object.entries({ "Rasa Sayange": [4, 1], "Lir-Ilir": [4, 1], "Stille Nacht": [3, 0], "Amazing Grace": [3, 1], "Auld Lang Syne": [4, 1], "Row, Row, Row Your Boat": [3, 0] })) [...INDONESIA, ...DUNIA].find(s => s.name === n).meter = m;
for (const l of [INDONESIA, DUNIA, POP, PERANG]) l.sort((a, b) => a.name.localeCompare(b.name, "id"));
// The song list's categories: Indonesia by province as before, every other song placed by name in KINDS
const SONGS = [...INDONESIA, ...DUNIA, ...POP, ...PERANG], NAMED = new Map([...DUNIA, ...POP, ...PERANG].map(s => [s.name, s]));
const SETS = [["Indonesia", INDONESIA, "Lagu Indonesia"],
  ...KINDS.map(([kind, title, names]) => [kind, names.map(n => NAMED.get(n)).sort((a, b) => a.name.localeCompare(b.name, "id")), title])];

/* ---------- Vowels ----------
   Dragging a singer sideways changes its vowel, so the vowels of a song are what move the singers left and right.
   A line written with the vowels of its words keeps them. Every other line gets vowels here: each voice walks
   across the vowels on its own path, one step every two or three seconds, and turns brighter as its line climbs. */
const WALK = [2, 3, 4, 3, 2, 1, 0, 1]; // a e i e a o u o
const REACH = [[0, 3], [0, 4], [1, 4], [0, 4]]; // vowels each voice may use: the bass never reaches "i", the alto never "u"
const PHASE = [0, 2, 6, 4]; // the tenor and the alto lean opposite ways
function colour(s, i, ev) {
  const [per, shift] = s.meter || [4, 0], bars = Math.max(1, Math.round(2.4 / (per * 60 / s.bpm))), step = per * bars;
  const seed = [...s.name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 997, 0), [lo, hi] = REACH[i];
  const mid = (ev.lo + ev.hi) / 2, span = Math.max(5, ev.hi - ev.lo);
  ev.forEach((e, k) => {
    const p = Math.floor((e.at - shift) / step + 1), path = WALK[(p + seed + PHASE[i]) % WALK.length];
    const v = Math.round(lo + path / 4 * (hi - lo) + (e.midi - mid) / span * 2.4);
    e.vowel = k === ev.length - 1 ? 2 : Math.max(lo, Math.min(hi, v)); // every line ends on an open "a"
  });
}

// Turns written parts, or the raw lines of a MIDI file, into the timed notes that the player reads
function prepare(s) {
  s.tracks = (s.parts || s.lines).map((p, i) => {
    const own = s.vow && s.vow[i], ev = []; let at = 0, n = 0;
    const said = () => own ? VOWELS.indexOf(own[n++ % own.length]) : 2;
    if (s.lines) for (const e of p) { ev.push({ ...e, vowel: said() }); at = e.at + e.dur; } else
    for (const tok of p.trim().split(/\s+/)) {
      const [note, len] = tok.split("*"), dur = len ? +len : 1;
      if (note !== "r") {
        const m = /^([A-G])([#b]?)(\d)$/.exec(note);
        ev.push({ at, dur, midi: 12 * (+m[3] + 1) + ROOT[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0), vowel: said() });
      }
      at += dur;
    }
    ev.forEach((e, k) => { e.tied = !!ev[k + 1] && Math.abs(ev[k + 1].at - e.at - e.dur) < 1e-6; });
    s.len = Math.max(s.len || 0, at);
    const ms = ev.length ? ev.map(e => e.midi) : [60, 72]; ev.lo = Math.min(...ms) - 1; ev.hi = Math.max(...ms) + 1;
    if (!own && ev.length) colour(s, i, ev);
    return ev;
  });
  return s;
}
SONGS.forEach(prepare);
