"use strict";
(() => {
/* The tools on the left: Rec records the sound or a video of the stage, Music Maker writes a tune, MIDI opens and saves .mid files.
   Runs after the main script and uses its player (load, start, pause, cur, song, ctx, choir, say). */
let saver = null; // how files are saved; null where a page may not save
const alone = !(window.claude && claude.use); // outside claude.ai the browser downloads the file itself
const direct = { save: async ({ filename, data }) => { const a = document.createElement("a"), u = URL.createObjectURL(new Blob([data])); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); } };
const saving = (alone ? Promise.resolve(direct) : claude.use("downloads").catch(() => null)).then(d => { saver = d; document.querySelectorAll("[data-save]").forEach(b => b.hidden = !d); });
async function saveFile(filename, data, note) {
  await saving; if (!saver) return note("Berkas tidak bisa disimpan dari tampilan ini. Coba buka halaman ini di claude.ai.");
  try { await saver.save({ filename, data }); note("Tersimpan: " + filename); }
  catch (e) { note(e && e.code === "declined" ? "Penyimpanan dibatalkan." : e && e.code === "rate_limited" ? "Tunggu sebentar, lalu coba lagi." : e && e.code === "host_unavailable" ? "Aplikasi ini belum bisa menyimpan berkas. Buka halaman ini di peramban." : e && e.code === "too_large" ? "Rekaman terlalu besar untuk disimpan. Rekam lebih singkat." : "Berkas belum tersimpan. Coba lagi."); }
}
const safe = t => t.replace(/[^\p{L}\p{N} ._-]+/gu, "").trim().slice(0, 60) || "Nusantara Opera";
function sheet(id, title, body) {
  const box = $(id);
  box.innerHTML = `<div class="top"><h2 id="${id}Title">${title}</h2><button class="shut" type="button" aria-label="Tutup ${title}"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg></button></div><div class="pane">${body}</div>`;
  box.querySelector(".shut").onclick = () => box.close(); box.addEventListener("click", e => { if (e.target === box) box.close(); });
  return box;
}
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; if (tag === "button") n.type = "button"; return n; };

/* ---------- Rec ---------- */
const ASK = "Pilih yang mau direkam. Video merekam seluruh layar beserta suaranya, mendatar 16:9, tanpa tombol di pojok atas.";
const recbox = sheet("recbox", "Rekaman", `<p id="recnote" role="status"></p><div class="duo">
  <button id="recaudio" class="btn" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" aria-hidden="true"><path d="M3 10v4M7.500 6v12M12 3v18M16.500 7v10M21 10v4"/></svg>Audio saja</button>
  <button id="recvideo" class="btn" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="13" height="12" rx="3"/><path d="M15 11l7-4v10l-7-4z"/></svg>Video</button></div><div id="takes"></div>`);
// MP4 and M4A first, since more phones and chat apps play them
const KINDS = {
  audio: { max: 600, types: ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/webm", "audio/mp4"] },
  video: { max: 300, types: ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E028,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"] }
};
let tape = null; const takes = [];

// Films the whole page as it looks on screen, minus the corner buttons, which a viewer cannot press.
// The still scenery is drawn once; the singers, titles, name row and every control are drawn each frame
// from the live layout. A canvas never shows the pointer.
function filmer() {
  const page = () => document.body.getBoundingClientRect();
  const canvas = el("canvas"), g = canvas.getContext("2d"), still = el("canvas"), over = el("canvas"), o = over.getContext("2d");
  canvas.width = still.width = over.width = 1280; canvas.height = still.height = over.height = 720;
  const probe = el("i"); probe.hidden = true; document.body.append(probe);
  const night = () => { const t = document.documentElement.dataset.theme; return t ? t === "dark" : matchMedia("(prefers-color-scheme:dark)").matches; };
  let on = true, key = "", colors = {};
  const color = n => colors[n] || (probe.style.color = `var(${n})`, colors[n] = getComputedStyle(probe).color);
  // An SVG drawn as a picture cannot see the page's CSS, so its colours travel with it
  function picture(node, w, h) {
    let s = new XMLSerializer().serializeToString(node); const dim = node.querySelector(".dim"), css = [...new Set(s.match(/--[\w-]+(?=\))/g) || [])].map(n => `${n}:${color(n)}`).join(";");
    s = s.replace(/light-dark\(([^,()]+),([^()]+)\)/g, night() ? "$2" : "$1").replace("<svg", `<svg width="${w}" height="${h}" style="font-family:'Trebuchet MS',sans-serif;${css}"`).replace(">", `><style>.dim{filter:${dim ? getComputedStyle(dim).filter : "none"}}</style>`);
    const url = URL.createObjectURL(new Blob([s], { type: "image/svg+xml" }));
    return new Promise((ok, no) => { const i = new Image(); i.onload = () => { URL.revokeObjectURL(url); ok(i); }; i.onerror = () => { URL.revokeObjectURL(url); no(new Error("picture")); }; i.src = url; });
  }
  const font = c => `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
  const clear = v => !v || v === "transparent" || /^rgba\(.*,\s*0\)$/.test(v);
  const ink = (v, s) => /^currentcolor$/i.test(v) ? s.color : v;
  const round = (r, c) => { const v = c.borderTopLeftRadius || "0"; return Math.min(r.width / 2, r.height / 2, v.endsWith("%") ? parseFloat(v) / 100 * Math.min(r.width, r.height) : parseFloat(v) || 0); };
  const box = (x, y, w, h, q) => { o.beginPath(); if (o.roundRect && q) o.roundRect(x, y, w, h, q); else o.rect(x, y, w, h); };

  // Text goes down word by word where the page laid it out, so wrapping and centring match the screen.
  // A word broken over lines is shared out by width, with a hyphen where a soft hyphen broke it.
  function words(t, c, a) {
    o.font = font(c); o.fillStyle = c.color; o.globalAlpha = a; o.textAlign = "left"; o.textBaseline = "alphabetic";
    const range = document.createRange(), wide = s => o.measureText(s.replace(/\u00AD/g, "")).width;
    const put = (s, x, r) => { const m = o.measureText(s), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent; o.fillText(s, x, up === undefined ? r.top + r.height * .78 : r.top + (r.height - up - down) / 2 + up); };
    for (const m of t.data.matchAll(/\S+/g)) {
      range.setStart(t, m.index); range.setEnd(t, m.index + m[0].length); const lines = [], w = m[0]; let at = 0;
      for (const r of range.getClientRects()) if (r.width) { const l = lines.find(l => Math.abs(l.r.top - r.top) < 2); if (!l) lines.push({ r, x: r.left, end: r.right }); else { l.x = Math.min(l.x, r.left); l.end = Math.max(l.end, r.right); } }
      lines.forEach((l, i) => {
        let k = w.length, best = Infinity; const last = i === lines.length - 1;
        if (!last) for (let j = at + 1; j < w.length; j++) { const d = Math.abs(wide(w.slice(at, j)) + (w[j - 1] === "\u00AD" ? wide("-") : 0) - (l.end - l.x)); if (d < best) { best = d; k = j; } }
        put(w.slice(at, k).replace(/\u00AD$/, last ? "" : "-").replace(/\u00AD/g, ""), l.x, l.r); at = k;
      });
    }
  }
  function slider(n, c, r, a) { // the page's own sliders, and the browser's plain one used for tempo
    const p = Math.min(1, Math.max(0, (n.value - n.min) / (n.max - n.min) || 0)), own = n.classList.contains("line"), small = !!n.closest(".mix");
    const th = own ? (small ? 5 : 7) : 7, d = own ? (small ? (innerWidth >= 760 ? 18 : 15) : 20) : 16, hot = own || clear(c.accentColor) ? color("--hot") : c.accentColor;
    const y = r.top + r.height / 2, x = r.left + d / 2 + p * (r.width - d);
    o.globalAlpha = a; box(r.left, y - th / 2, r.width, th, th / 2);
    if (own) { o.fillStyle = "#ffffff4d"; o.fill(); } else { o.fillStyle = "#3b3b3b"; o.fill(); o.strokeStyle = "#858585"; o.lineWidth = 1; o.stroke(); }
    o.fillStyle = hot; box(r.left, y - th / 2, own ? p * r.width : x - r.left, th, th / 2); o.fill();
    o.fillStyle = own ? "#fff" : hot; o.beginPath(); o.arc(x, y, d / 2, 0, 7); o.fill();
  }
  function tick(n, c, r, a) {
    const s = Math.min(r.width, r.height), x = r.left + (r.width - s) / 2, y = r.top + (r.height - s) / 2, hot = clear(c.accentColor) ? color("--hot") : c.accentColor;
    o.globalAlpha = a; box(x, y, s, s, 2.5);
    if (!n.checked) { o.fillStyle = "#3b3b3b"; o.fill(); o.strokeStyle = "#858585"; o.lineWidth = 1; return o.stroke(); }
    o.fillStyle = hot; o.fill(); o.strokeStyle = "#333"; o.lineWidth = s * .14; o.lineCap = "butt"; o.lineJoin = "miter";
    o.beginPath(); o.moveTo(x + s * .2, y + s * .5); o.lineTo(x + s * .4, y + s * .7); o.lineTo(x + s * .8, y + s * .3); o.stroke();
  }

  // Icons and the running score are drawn as vectors; the score only draws the notes in view
  const paths = new WeakMap(), spots = new WeakMap();
  function vectors(svg, r, a) {
    const vb = svg.viewBox && svg.viewBox.baseVal, m = vb && vb.width ? Math.min(r.width / vb.width, r.height / vb.height) : 1;
    o.save(); o.translate(r.left + (vb && vb.width ? (r.width - vb.width * m) / 2 - vb.x * m : 0), r.top + (vb && vb.height ? (r.height - vb.height * m) / 2 - vb.y * m : 0)); o.scale(m, m);
    for (const k of svg.children) shape(k, a, r.width / m);
    o.restore();
  }
  function shape(n, a, view) {
    const s = getComputedStyle(n), t = n.tagName; if (s.display === "none" || s.visibility === "hidden") return; a *= +s.opacity; if (!a) return;
    o.save(); const list = n.transform && n.transform.baseVal; let dx = 0;
    if (list) for (let i = 0; i < list.numberOfItems; i++) { const q = list.getItem(i).matrix; o.transform(q.a, q.b, q.c, q.d, q.e, q.f); dx += q.e; }
    if (t === "g") {
      let kids = [...n.children];
      if (kids.length > 80) { // a long strip of notes: keep what sits in the window
        let seen = spots.get(n); // a path running the strip's whole length (the bar lines) has no single place and is always kept
        if (!seen || seen.length !== kids.length) spots.set(n, seen = kids.map(k => /V/.test(k.getAttribute("d") || "") ? NaN : parseFloat(k.getAttribute("x") || k.getAttribute("cx") || (/^M\s*(-?[\d.]+)/.exec(k.getAttribute("d") || "") || [])[1])));
        kids = kids.filter((k, i) => !(seen[i] + dx > -30 && seen[i] + dx < view + 30) ? isNaN(seen[i]) : true);
      }
      kids.forEach(k => shape(k, a, view));
    } else if (t === "text") {
      o.font = font(s); o.textAlign = s.textAnchor === "middle" ? "center" : s.textAnchor === "end" ? "right" : "left"; o.textBaseline = "alphabetic";
      const fill = ink(s.fill, s); if (fill !== "none") { o.globalAlpha = a * +s.fillOpacity; o.fillStyle = fill; o.fillText(n.textContent, parseFloat(n.getAttribute("x")) || 0, parseFloat(n.getAttribute("y")) || 0); }
    } else {
      let p = null; const num = k => parseFloat(n.getAttribute(k)) || 0;
      if (t === "path") { const d = n.getAttribute("d") || "", c = paths.get(n); if (c && c.d === d) p = c.p; else paths.set(n, { d, p: p = new Path2D(d) }); }
      else if (t === "circle" || t === "ellipse") { p = new Path2D(); p.ellipse(num("cx"), num("cy"), num(t === "circle" ? "r" : "rx"), num(t === "circle" ? "r" : "ry"), 0, 0, 7); }
      else if (t === "rect") { p = new Path2D(); p.rect(num("x"), num("y"), num("width"), num("height")); }
      if (p) {
        const fill = ink(s.fill, s), line = ink(s.stroke, s);
        if (fill !== "none") { o.globalAlpha = a * +s.fillOpacity; o.fillStyle = fill; o.fill(p); }
        if (line !== "none") { o.globalAlpha = a * +s.strokeOpacity; o.strokeStyle = line; o.lineWidth = parseFloat(s.strokeWidth) || 1; o.lineCap = s.strokeLinecap; o.lineJoin = s.strokeLinejoin; o.stroke(p); }
      }
    }
    o.restore();
  }
  // Boxes, text, sliders and icons, in page order
  function paint(n, a) {
    const c = getComputedStyle(n); if (c.display === "none" || c.visibility === "hidden") return; a *= +c.opacity; if (!a) return;
    const r = n.getBoundingClientRect();
    if (n.tagName !== "INPUT" && r.width && r.height && !clear(c.backgroundColor)) { o.globalAlpha = a; o.fillStyle = c.backgroundColor; box(r.left, r.top, r.width, r.height, round(r, c)); o.fill(); }
    if (n instanceof SVGSVGElement) return vectors(n, r, a);
    if (n.tagName === "INPUT") return n.type === "checkbox" ? tick(n, c, r, a) : n.type === "range" ? slider(n, c, r, a) : 0;
    const cut = c.overflow !== "visible"; if (cut) { o.save(); box(r.left, r.top, r.width, r.height, round(r, c)); o.clip(); }
    for (const k of n.childNodes) if (k.nodeType === 3) words(k, c, a); else if (k.nodeType === 1) paint(k, a);
    if (cut) o.restore();
  }
  function heads() { // the title, and the song line in place of any passing tip
    o.textAlign = "center"; o.textBaseline = "middle"; o.globalAlpha = 1;
    [[document.querySelector("h1"), "Nusantara Opera"], [$("hint"), `${cur.name}: ${cur.by}`]].forEach(([node, text]) => {
      const c = getComputedStyle(node), r = node.getBoundingClientRect(), line = parseFloat(c.lineHeight), bits = text.split(" "); o.font = font(c); o.fillStyle = c.color;
      let rows = [text]; const wide = t => o.measureText(t).width;
      if (wide(text) > r.width) rows = bits.slice(1).map((_, k) => [bits.slice(0, k + 1).join(" "), bits.slice(k + 1).join(" ")]).sort((a, b) => Math.max(...a.map(wide)) - Math.max(...b.map(wide)))[0];
      rows.forEach((t, k) => o.fillText(t, r.left + r.width / 2, r.top + line * (k + .5)));
    });
  }
  // Every take is landscape 16:9. A wide page is fitted whole; a tall one is set side by side,
  // the stage on the left and the name row with the controls on the right, at one scale.
  function layout() {
    const P = page(), S = $("stage").getBoundingClientRect(), n = $("names").getBoundingClientRect(), d = $("deck").getBoundingClientRect(), w = canvas.width, h = canvas.height;
    const at = (r, z, x, y) => [z, 0, 0, z, x - r.left * z, y - r.top * z];
    if (P.width / P.height >= 1.25) { const z = Math.min(w / P.width, h / P.height), t = at(P, z, (w - P.width * z) / 2, (h - P.height * z) / 2); return { S, z, stage: t, rest: t, split: false }; }
    const B = { left: Math.min(n.left, d.left), top: n.top, width: Math.max(n.right, d.right) - Math.min(n.left, d.left), height: d.bottom - n.top }, gap = 28;
    const z = Math.min(h / S.height, (h - 40) / B.height, (w - gap * 3) / (S.width + B.width)), x = (w - (S.width + B.width) * z - gap) / 2;
    return { S, z, stage: at(S, z, x, (h - S.height * z) / 2), rest: at(B, z, x + S.width * z + gap, (h - B.height * z) / 2), split: true };
  }
  const corner = (c, L) => { if (!L.split) return; const q = 18 / L.z; c.beginPath(); if (c.roundRect) c.roundRect(L.S.left, L.S.top, L.S.width, L.S.height, q); else c.rect(L.S.left, L.S.top, L.S.width, L.S.height); c.clip(); };
  async function shot() {
    const L = layout(), S = L.S, w = canvas.width, h = canvas.height, now = [venue.name, ...L.stage, ...L.rest, S.width, S.height, night()].join();
    const cast = picture($("stage"), S.width * L.z, S.height * L.z);
    o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, w, h);
    o.setTransform(...L.stage); heads(); o.setTransform(...L.rest); paint($("names"), 1); paint($("deck"), 1);
    if (now !== key) {
      colors = {}; const back = await picture($("scene"), S.width * L.z, S.height * L.z), s = still.getContext("2d");
      s.setTransform(1, 0, 0, 1, 0, 0); s.fillStyle = getComputedStyle(document.body).backgroundColor; s.fillRect(0, 0, w, h);
      s.save(); s.setTransform(...L.stage); corner(s, L); s.drawImage(back, S.left, S.top, S.width, S.height); s.restore(); key = now;
    }
    const pic = await cast;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(still, 0, 0); g.save(); g.setTransform(...L.stage); corner(g, L); g.drawImage(pic, S.left, S.top, S.width, S.height); g.restore();
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(over, 0, 0);
  }
  async function roll() { while (on) { const t = performance.now(); await shot().catch(() => {}); await new Promise(r => setTimeout(r, Math.max(4, 33 - performance.now() + t))); } }
  return { canvas, shot, roll, stop() { on = false; probe.remove(); } };
}
async function record(kind) {
  const { types, max } = KINDS[kind], can = window.MediaRecorder ? types.filter(t => MediaRecorder.isTypeSupported(t)) : [], film = kind === "video";
  const no = () => { $("recnote").textContent = film ? "Peramban ini belum bisa merekam video. Coba Audio saja." : "Peramban ini tidak mendukung perekaman suara."; if (!recbox.open) recbox.showModal(); };
  wake(); if (!can.length || film && !HTMLCanvasElement.prototype.captureStream) return no();
  recbox.close(); const dest = ctx.createMediaStreamDestination(), late = ctx.createDelay(1), camera = film ? filmer() : null, parts = [], name = cur.name, face = $("rec").querySelector("span");
  late.delayTime.value = film ? Math.min(.6, (ctx.outputLatency || ctx.baseLatency || 0) + .03) : 0; // the picture follows what the speaker plays
  choir.out.connect(late).connect(dest); tape = { stop() {} }; let r = null, type = "", tick = 0, t0 = 0;
  const end = () => { clearInterval(tick); rest.tape = null; choir.out.disconnect(late); if (camera) camera.stop(); tape = null; face.textContent = "Rec"; $("rec").setAttribute("aria-pressed", false); $("rec").setAttribute("aria-label", "Rekam audio atau video"); };
  try {
    if (camera) { await document.fonts.ready; await camera.shot(); camera.roll(); }
    const stream = film ? new MediaStream([...camera.canvas.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]) : dest.stream;
    for (type of can) try { r = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 160000, videoBitsPerSecond: 3000000 }); r.start(1000); break; } catch (e) { r = null; }
    if (!r) throw new Error("recorder");
  } catch (e) { end(); return no(); }
  t0 = Date.now(); tape = r; let since = 0; // while the page is hidden the take holds still, and its clock with it
  rest.tape = { film, hide() { if (r.state !== "recording") return false; r.pause(); since = Date.now(); return true; }, show() { if (r.state === "paused") { t0 += Date.now() - since; r.resume(); } }, stop() { this.show(); r.stop(); } };
  tick = setInterval(() => { if (r.state !== "recording") return; const s = (Date.now() - t0) / 1000; face.textContent = clockOf(s); if (s > max) r.state === "recording" && r.stop(); }, 250);
  r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
  r.onstop = () => {
    const sec = (Date.now() - t0) / 1000; end(); pause();
    const blob = new Blob(parts, { type: type.split(";")[0] }); if (!blob.size) return say("Rekaman kosong.");
    takes.unshift({ blob, film, url: URL.createObjectURL(blob), name: name + " " + (takes.length + 1), sec, ext: type.includes("mp4") ? (film ? "mp4" : "m4a") : "webm" });
    if (takes.length > 8) URL.revokeObjectURL(takes.pop().url);
    $("recnote").textContent = "Rekaman hilang jika halaman ditutup, jadi simpan yang kamu suka."; paintTakes(); recbox.showModal();
  };
  face.textContent = "0:00"; $("rec").setAttribute("aria-pressed", true); $("rec").setAttribute("aria-label", "Hentikan rekaman"); say(`Merekam ${film ? "video" : "audio"}. Putar lagu atau nyanyikan sendiri, lalu tekan Rec lagi.`, 4000);
}
function paintTakes() {
  $("takes").replaceChildren(...takes.map(t => {
    const d = el("div", "take"), a = el(t.film ? "video" : "audio"), b = el("button", "btn soft", t.film ? "Simpan video" : "Simpan audio"); d.append(el("b", "", `${t.name} (${clockOf(t.sec)})`));
    a.controls = true; a.playsInline = true; a.src = t.url; a.onplay = () => pause(); b.dataset.save = ""; b.hidden = !saver; b.onclick = () => saveFile(`${safe(t.name)}.${t.ext}`, t.blob, m => $("recnote").textContent = m); d.append(a, b); return d;
  }));
}
$("rec").onclick = () => { if (tape) return tape.stop(); $("recnote").textContent = ASK; recbox.showModal(); };
$("recaudio").onclick = () => record("audio"); $("recvideo").onclick = () => record("video");
recbox.addEventListener("close", () => recbox.querySelectorAll("audio,video").forEach(a => a.pause()));

/* ---------- Music Maker ---------- */
const ROWSET = ["3'", "2'", "1'", "7", "6", "5", "4", "3", "2", "1", "7,", "6,", "5,"], CW = 30, CH = 28, DO = 65;
const semi = d => DEG[d[0]] + (d[1] === "'" ? 12 : d[1] === "," ? -12 : 0);
const STYLES = [["oom", "Riang"], ["kron", "Keroncong"], ["arp", "Mengalun"], ["hold", "Paduan suara"], ["drum", "Tifa"]], LENS = [[1, "½"], [2, "1"], [3, "1½"], [4, "2"], [8, "4"]];
const sample = () => ({ name: "Laguku", bars: 4, beats: 4, bpm: 108, style: "oom", notes: [[0, 2, 5], [2, 2, 7], [4, 2, 5], [6, 2, 2], [8, 2, 3], [10, 2, 4], [12, 4, 5], [16, 2, 6], [18, 2, 4], [20, 2, 5], [22, 2, 7], [24, 4, 8], [28, 4, 9]].map(([s, l, r]) => ({ s, l, r })) });
const keep = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
const sound = d => d && Array.isArray(d.notes) && d.bars > 0 && d.bars <= 32 && [2, 3, 4].includes(d.beats);
let draft = keep("nusantara-opera-draf"), shelf = keep("nusantara-opera-lagu"), past = [], len = 2, made = null;
if (!sound(draft)) draft = sample(); if (!Array.isArray(shelf)) shelf = []; shelf = shelf.filter(sound);
const makebox = sheet("makebox", "Music Maker", `<p>Ketuk petak untuk menulis melodi sopran, ketuk not untuk menghapusnya. Bas, tenor, dan alto mengiringi sendiri.</p>
  <div class="picks"><fieldset><legend>Panjang not (ketuk)</legend><div id="lens"></div></fieldset></div>
  <div class="roll"><svg id="rollkeys" aria-hidden="true"></svg><div id="rollview" tabindex="0" aria-label="Petak melodi, geser ke samping"><svg id="rollgrid"></svg></div></div>
  <div class="acts"><button id="hear" class="btn" type="button">Dengarkan</button><button id="show" class="btn soft" type="button">Ke panggung</button><button id="undo" class="btn soft" type="button">Urungkan</button><button id="wipe" class="btn soft" type="button">Kosongkan</button></div>
  <div class="picks"><fieldset><legend>Gaya iringan</legend><div id="styles"></div></fieldset><fieldset><legend>Birama</legend><div id="metre"></div></fieldset><fieldset><legend id="barsof"></legend><div><button id="less" type="button" aria-label="Kurangi satu birama">−</button><button id="more" type="button" aria-label="Tambah satu birama">+</button></div></fieldset></div>
  <div class="acts"><label class="vh" for="tune-name">Judul lagu</label><input id="tune-name" class="named" maxlength="40" autocomplete="off" placeholder="Judul lagu"><button id="keep" class="btn soft" type="button">Simpan di sini</button></div>
  <p id="makenote" role="status"></p><div id="shelf"></div>`);
const steps = () => draft.bars * draft.beats * 2;
// Picks the chord that covers most of the melody in each half bar, ending at home
function chordsFor(ev) {
  const half = draft.beats === 4 ? 2 : draft.beats, n = draft.bars * draft.beats / half, names = Object.keys({ C: 0, G: 0, F: 0, Am: 0, Dm: 0, Em: 0 }), lean = { C: .35, G: .2, F: .2, Am: .1, Dm: .1, Em: 0 }, out = []; let last = "C";
  for (let k = 0; k < n; k++) {
    const a = k * half, inside = ev.filter(e => e.at < a + half && e.at + e.dur > a); let best = null;
    if (inside.length) for (const c of names) {
      const r = ROOT[c[0]], pcs = QUAL[c.slice(1)].map(x => (x + r) % 12); let w = lean[c] + (c === last ? -.05 : 0) + (k === 0 && c === "C" ? .5 : 0) + (k === n - 1 && c === "C" ? 1.5 : 0);
      inside.forEach(e => { const d = Math.min(a + half, e.at + e.dur) - Math.max(a, e.at), pc = (e.deg + 24) % 12; w += pcs.includes(pc) ? d * (e.at <= a ? 1.3 : 1) : -d * .7; });
      if (!best || w > best.w) best = { w, c };
    }
    last = best ? best.c : k === n - 1 ? "C" : last; out.push(last);
  }
  const per = draft.beats / half, bars = []; for (let b = 0; b < draft.bars; b++) bars.push(out.slice(b * per, b * per + per).join(" ")); return bars.join("|");
}
function compose() {
  const ev = draft.notes.slice().sort((a, b) => a.s - b.s).map(n => ({ at: n.s / 2, dur: n.l / 2, deg: semi(ROWSET[n.r]) })); if (!ev.length) return null;
  return prepare(arrange({ name: draft.name.trim() || "Laguku", by: "Gubahanmu", bpm: draft.bpm, beats: draft.beats, to: DO, styles: [draft.style], vow: "aoeaiuea", ch: chordsFor(ev), tuned: { ev, len: draft.bars * draft.beats, bad: "" } }));
}
function edit(f) { past.push(JSON.stringify(draft)); if (past.length > 60) past.shift(); f(); if (song && song === made) pause(); made = null; paintMaker(); }
function paintMaker() {
  const n = steps(), H = ROWSET.length * CH, W = n * CW; keep("nusantara-opera-draf", draft);
  $("rollkeys").setAttribute("viewBox", `0 0 34 ${H}`); $("rollkeys").setAttribute("height", H);
  $("rollkeys").innerHTML = ROWSET.map((d, r) => `<text x="17" y="${r * CH + 19.5}">${d[0]}</text>${d[1] ? `<circle cx="17" cy="${r * CH + (d[1] === "'" ? 4.5 : 24)}" r="1.700" fill="currentColor"/>` : ""}`).join("");
  const g = $("rollgrid"); g.setAttribute("width", W); g.setAttribute("height", H); g.setAttribute("viewBox", `0 0 ${W} ${H}`);
  g.innerHTML = ROWSET.map((d, r) => `<rect y="${r * CH}" width="${W}" height="${CH}" fill="currentColor" opacity="${d[0] === "1" ? .13 : r % 2 ? .05 : .02}"/>`).join("") + `<path d="${Array.from({ length: n }, (_, k) => k % 2 ? "" : `M${k * CW} 0V${H}`).join("")}" stroke="currentColor" opacity=".16"/><path d="${Array.from({ length: draft.bars }, (_, k) => `M${k * draft.beats * 2 * CW + .5} 0V${H}`).join("")}" stroke="currentColor" stroke-width="2" opacity=".5"/>` +
    draft.notes.map(x => `<rect x="${x.s * CW + 2}" y="${x.r * CH + 3}" width="${x.l * CW - 4}" height="${CH - 6}" rx="8" fill="#b93a22"/><text x="${x.s * CW + Math.min(x.l * CW, 30) / 2}" y="${x.r * CH + 19.5}" style="fill:#fff">${ROWSET[x.r][0]}</text>`).join("") + `<path id="head" d="M0 0V${H}" stroke="#b93a22" stroke-width="3" visibility="hidden"/><rect class="cell" width="${W}" height="${H}" fill="transparent"/>`;
  const chips = (id, list, on, f) => $(id).replaceChildren(...list.map(([v, t]) => { const b = el("button", "", t); b.setAttribute("aria-pressed", v === on); b.onclick = () => f(v); return b; }));
  chips("lens", LENS, len, v => { len = v; paintMaker(); }); chips("styles", STYLES, draft.style, v => edit(() => draft.style = v));
  chips("metre", [[2, "2/4"], [3, "3/4"], [4, "4/4"]], draft.beats, v => edit(() => { draft.beats = v; trimNotes(); }));
  $("barsof").textContent = draft.bars + " birama"; $("undo").disabled = !past.length; if (document.activeElement !== $("tune-name")) $("tune-name").value = draft.name;
  $("shelf").replaceChildren(...(shelf.length ? [el("h3", "", "Lagu tersimpan")] : []), ...shelf.map((d, k) => { const w = el("div", "acts"), a = el("button", "btn soft", d.name), x = el("button", "btn soft", "Hapus"); a.onclick = () => edit(() => draft = JSON.parse(JSON.stringify(d))); x.setAttribute("aria-label", "Hapus " + d.name); x.onclick = () => { shelf.splice(k, 1); keep("nusantara-opera-lagu", shelf); paintMaker(); }; w.append(a, x); return w; }));
}
const trimNotes = () => { const n = steps(); draft.notes = draft.notes.filter(x => x.s < n).map(x => ({ ...x, l: Math.min(x.l, n - x.s) })); };
$("rollgrid").addEventListener("click", e => {
  const b = $("rollgrid").getBoundingClientRect(), s = Math.floor((e.clientX - b.left) / CW), r = Math.floor((e.clientY - b.top) / CH); if (s < 0 || s >= steps() || !ROWSET[r]) return;
  const hit = draft.notes.find(x => x.r === r && s >= x.s && s < x.s + x.l);
  edit(() => {
    if (hit) return draft.notes.splice(draft.notes.indexOf(hit), 1);
    const l = Math.min(len, steps() - s); // one voice: a new note shortens or replaces what it meets
    draft.notes = draft.notes.filter(x => !(x.s >= s && x.s < s + l)).map(x => x.s < s && x.s + x.l > s ? { ...x, l: s - x.s } : x).concat({ s, l, r });
  });
  if (!hit) { wake(); if (!song) { voiceOn(3, DO + semi(ROWSET[r]), 2, false); clearTimeout(edit.t); edit.t = setTimeout(() => { if (!song) voiceOff(3); }, 320); } }
});
function listen() { if (song && song === made) return pause(); made = compose(); if (!made) return $("makenote").textContent = "Tulis dulu beberapa not."; $("makenote").textContent = ""; load(made); }
$("hear").onclick = listen; $("show").onclick = () => { made = compose(); if (!made) return $("makenote").textContent = "Tulis dulu beberapa not."; makebox.close(); load(made); };
$("undo").onclick = () => { if (past.length) { draft = JSON.parse(past.pop()); if (song && song === made) pause(); made = null; paintMaker(); } };
$("wipe").onclick = () => edit(() => draft.notes = []);
$("less").onclick = () => draft.bars > 1 && edit(() => { draft.bars--; trimNotes(); }); $("more").onclick = () => draft.bars < 32 && edit(() => draft.bars++);
$("tune-name").oninput = e => { draft.name = e.target.value; keep("nusantara-opera-draf", draft); };
$("keep").onclick = () => { draft.name = draft.name.trim() || "Laguku"; const k = shelf.findIndex(d => d.name === draft.name), d = JSON.parse(JSON.stringify(draft)); if (k < 0) shelf.unshift(d); else shelf[k] = d; keep("nusantara-opera-lagu", shelf); paintMaker(); $("makenote").textContent = `"${draft.name}" tersimpan di peramban ini.`; };
setInterval(() => { if (!makebox.open) return; const on = !!song && song === made, h = $("head"); $("hear").textContent = on ? "Berhenti" : "Dengarkan"; if (!h) return; h.setAttribute("visibility", on ? "visible" : "hidden"); if (on) { const x = Math.max(0, beatNow()) * 2 * CW, v = $("rollview"); h.setAttribute("transform", `translate(${x} 0)`); if (x < v.scrollLeft || x > v.scrollLeft + v.clientWidth - 40) v.scrollLeft = x - 30; } }, 50);
$("maker").onclick = () => { paintMaker(); makebox.showModal(); };

/* ---------- MIDI ---------- */
// Reads a standard MIDI file into notes in beats; drums (channel 10) are left out
function readMidi(buf) {
  const d = new DataView(buf), u = new Uint8Array(buf); let p = 0; const str = n => String.fromCharCode(...u.subarray(p, p += n)), u32 = () => (p += 4, d.getUint32(p - 4)), u16 = () => (p += 2, d.getUint16(p - 2)), vlq = () => { let v = 0, b; do { b = u[p++]; v = v << 7 | b & 127; } while (b & 128); return v; };
  if (str(4) !== "MThd") throw Error("bukan MIDI"); const head = u32(), end = p + head; u16(); const count = u16(), div = u16(); p = end; if (div & 0x8000 || !div) throw Error("pembagian waktu");
  const notes = [], tempos = []; let metre = 4;
  for (let t = 0; t < count && p + 8 <= u.length; t++) {
    const id = str(4), size = u32(), stop = Math.min(p + size, u.length); if (id !== "MTrk") { p = stop; t--; continue; }
    let at = 0, run = 0; const open = {};
    while (p < stop) {
      at += vlq(); let b = u[p]; if (b & 128) { p++; if (b < 240) run = b; } else b = run;
      if (b === 255) { const k = u[p++], n = vlq(); if (k === 81) tempos.push([at / div, 6e7 / (u[p] << 16 | u[p + 1] << 8 | u[p + 2])]); if (k === 88 && !at) metre = u[p] * 4 / 2 ** u[p + 1]; p += n; }
      else if (b === 240 || b === 247) p += vlq();
      else if (!b) throw Error("data rusak");
      else {
        const kind = b >> 4, ch = b & 15, x = u[p++], y = kind === 12 || kind === 13 ? 0 : u[p++];
        if (ch === 9 || (kind !== 8 && kind !== 9)) continue; const key = ch * 128 + x, o = open[key];
        if (o !== undefined) { if (at > o) notes.push({ at: o / div, dur: (at - o) / div, midi: x, src: t * 16 + ch }); delete open[key]; }
        if (kind === 9 && y) open[key] = at;
      }
    }
    p = stop;
  }
  return { notes, bpm: tempos.length ? tempos[0][1] : 120, metre: metre >= 2 && metre <= 12 ? metre : 4 };
}
// Four single lines from any texture: top note to the soprano, lowest to the bass, the two most fitting between them
function toQuartet({ notes, bpm, metre }, name) {
  const q = x => Math.round(x * 4) / 4; notes = notes.map(n => ({ ...n, at: q(n.at), dur: Math.max(.25, q(n.at + n.dur) - q(n.at)) })); if (!notes.length) throw Error("kosong");
  const first = Math.floor(Math.min(...notes.map(n => n.at)) / metre) * metre; notes = notes.map(n => ({ ...n, at: n.at - first })).filter(n => n.at < 1200);
  const parts = [...new Set(notes.map(n => n.src))].map(s => notes.filter(n => n.src === s)), mean = l => l.reduce((a, n) => a + n.midi, 0) / l.length;
  const lone = l => { l = l.slice().sort((a, b) => a.at - b.at || b.midi - a.midi); const o = []; for (const n of l) { const z = o[o.length - 1]; if (z && z.at === n.at) continue; if (z && z.at + z.dur > n.at) z.dur = n.at - z.at; o.push({ at: n.at, dur: n.dur, midi: n.midi }); } return o; };
  let lines;
  if (parts.length === 4) lines = parts.sort((a, b) => mean(a) - mean(b)).map(lone);
  else {
    const cuts = [...new Set(notes.flatMap(n => [n.at, n.at + n.dur]))].sort((a, b) => a - b), byStart = notes.slice().sort((a, b) => a.at - b.at); lines = [[], [], [], []]; let live = [], k = 0; const lastOf = [48, 57, 64, 72];
    for (let c = 0; c < cuts.length - 1; c++) {
      const a = cuts[c], z = cuts[c + 1]; live = live.filter(n => n.at + n.dur > a); while (k < byStart.length && byStart[k].at <= a) live.push(byStart[k++]);
      const now = live.slice().sort((x, y) => x.midi - y.midi).filter((n, i, l) => !i || n.midi !== l[i - 1].midi); if (!now.length) continue;
      const pick = [null, null, null, now[now.length - 1]], rest = now.slice(0, -1); if (rest.length) pick[0] = rest.shift();
      const near = (l, t) => l.reduce((m, n) => !m || Math.abs(n.midi - t) < Math.abs(m.midi - t) ? n : m, null);
      if (rest.length) { pick[2] = near(rest, lastOf[2]); rest.splice(rest.indexOf(pick[2]), 1); } if (rest.length) { const below = rest.filter(n => n.midi < pick[2].midi); pick[1] = near(below.length ? below : rest, lastOf[1]); }
      pick.forEach((n, i) => { if (!n) return; lastOf[i] = n.midi; const l = lines[i], e = l[l.length - 1]; if (e && e.src === n && Math.abs(e.at + e.dur - a) < 1e-6) e.dur += z - a; else l.push({ at: a, dur: z - a, midi: n.midi, src: n }); });
    }
    lines.forEach(l => l.forEach(e => delete e.src));
  }
  // Move each line by octaves into its singer's range, then fold the strays
  lines.forEach((l, i) => { if (!l.length) return; const v = VOICES[i], shift = Math.round((v.mid - l.map(n => n.midi).sort((a, b) => a - b)[l.length >> 1]) / 12) * 12; l.forEach(n => { n.midi += shift; while (n.midi > v.hi) n.midi -= 12; while (n.midi < v.lo) n.midi += 12; }); });
  const hist = Array(12).fill(0); notes.forEach(n => hist[n.midi % 12] += n.dur); const W = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]; let key = 0, top = -1; for (let t = 0; t < 12; t++) { const s = W.reduce((a, w, j) => a + w * hist[(t + j) % 12], 0); if (s > top) { top = s; key = t; } }
  const s = prepare({ name, by: "Berkas MIDI", bpm: Math.max(40, Math.min(240, Math.round(bpm))), meter: [Math.max(1, Math.round(metre)), 0], home: 60 + key - (key > 7 ? 12 : 0), key, vow: ["u", "o", "a", "aoeai"], lines }); return s;
}
function writeMidi(s, tempo) {
  const DIV = 480, vlq = n => { const o = [n & 127]; while (n >>= 7) o.unshift(n & 127 | 128); return o; }, u32 = n => [n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255], txt = t => [...new TextEncoder().encode(t)];
  const chunk = ev => { ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]); let at = 0; const o = []; ev.forEach(([t, , d]) => { o.push(...vlq(t - at), ...d); at = t; }); o.push(0, 255, 47, 0); return [77, 84, 114, 107, ...u32(o.length), ...o]; }, title = t => { const b = txt(t).slice(0, 120); return [255, 3, b.length, ...b]; };
  const us = Math.round(6e7 / tempo), beats = (s.meter || [4])[0], all = [chunk([[0, 0, title(s.name)], [0, 1, [255, 81, 3, us >> 16 & 255, us >> 8 & 255, us & 255]], [0, 2, [255, 88, 4, beats, 2, 24, 8]]])];
  s.tracks.forEach((tr, i) => { const ev = [[0, 0, title(VOICES[i].name)], [0, 1, [192 + i, 52]], [0, 1, [176 + i, 10, [40, 54, 74, 88][i]]], [0, 1, [176 + i, 7, Math.round(state[i].vol * 1.27)]]]; tr.forEach(e => { const a = Math.round(e.at * DIV); ev.push([a, 3, [144 + i, e.midi, 92]], [Math.max(a + 1, Math.round((e.at + e.dur) * DIV) - 8), 2, [128 + i, e.midi, 0]]); }); all.push(chunk(ev)); });
  return new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 1, 0, all.length, DIV >> 8, DIV & 255, ...all.flat()]);
}
// claude.ai saves no .mid files, so there one travels in an uncompressed .zip
function zip(name, data) {
  let crc = ~0; for (const b of data) { crc ^= b; for (let k = 0; k < 8; k++) crc = crc >>> 1 ^ (crc & 1 ? 0xEDB88320 : 0); } crc = ~crc >>> 0;
  const n = new TextEncoder().encode(name), le = (v, c) => Array.from({ length: c }, (_, k) => v >>> k * 8 & 255), now = new Date(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, day = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate();
  const info = [...le(20, 2), ...le(0x800, 2), ...le(0, 2), ...le(time, 2), ...le(day, 2), ...le(crc, 4), ...le(data.length, 4), ...le(data.length, 4), ...le(n.length, 2), ...le(0, 2)];
  const local = [0x50, 0x4B, 3, 4, ...info, ...n], central = [0x50, 0x4B, 1, 2, ...le(20, 2), ...info, ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(0, 4), ...n], at = local.length + data.length;
  return new Uint8Array([...local, ...data, ...central, 0x50, 0x4B, 5, 6, ...le(0, 4), ...le(1, 2), ...le(1, 2), ...le(central.length, 4), ...le(at, 4), ...le(0, 2)]);
}
const midibox = sheet("midibox", "MIDI", `<h3>Buka berkas MIDI</h3><p>Pilih berkas .mid dari perangkatmu. Nadanya dibagi untuk bas, tenor, alto, dan sopran, dan bagian drum dilewati.</p><label class="btn">Pilih berkas<input id="midfile" class="vh" type="file" accept=".mid,.midi,audio/midi,audio/x-midi"></label>
  <h3>Simpan sebagai MIDI</h3><p id="midnow"></p><button id="midsave" class="btn soft" type="button" data-save hidden>Simpan MIDI</button><p id="midnote" role="status"></p>`);
$("midi").onclick = () => { $("midnow").textContent = `Lagu saat ini: ${cur.name}.${alone ? "" : " Berkas .mid disimpan di dalam .zip."}`; $("midsave").hidden = !saver; $("midnote").textContent = ""; midibox.showModal(); };
$("midfile").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  if (f.size > 4e6) return $("midnote").textContent = "Berkas terlalu besar. Batasnya 4 MB.";
  try { const s = toQuartet(readMidi(await f.arrayBuffer()), f.name.replace(/\.midi?$/i, "").slice(0, 60) || "Lagu MIDI"); midibox.close(); load(s); }
  catch (err) { $("midnote").textContent = err.message === "kosong" ? "Berkas ini tidak berisi nada selain drum." : "Berkas ini tidak bisa dibaca sebagai MIDI."; }
};
$("midsave").onclick = () => { const n = safe(cur.name); const mid = writeMidi(cur, cur.bpm * $("tempo").value / 100); saveFile(...(alone ? [n + ".mid", mid] : [n + ".zip", zip(n + ".mid", mid)]), m => $("midnote").textContent = m); };
})();
