/* Irises: a watercolour scene that paints itself in, stroke by stroke.
   Needs p5 (2.x) and p5.brush loaded first. Paints once, then stays;
   click / tap the painting to paint a new one. */
(function () {
  var sheet = document.getElementById("iris-sheet");
  if (!sheet) return;
  var statusEl = document.getElementById("iris-status");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // canvas dimensions (read by the vocabulary at call time)
  let W = 720, H = 360, m = 360;
  let brushScale = null;

  // The dials this style was tuned with.
  const S = { water: 0.55, coverage: 0.84, density: 0.5, scale: 1.1, soft: 0.7, glaze: 0.3, touch: 0.2, detail: 0.45, brushSize: 1.49, vivid: 0.45, flower: 1.8 };

  const PALETTE = {
    seed: 1874,
    ground: "#f4eee2",
    washes: ["#e6d6b8", "#d9c9a6", "#c8b8d6", "#b6c9a2"],
    foliage: ["#7fa565", "#5b8452", "#3c5f45", "#b9cf8a"],
    accents: ["#8a6bb8", "#6c4fa0", "#4e3a85", "#c9b3e0", "#b28fd0"],
    highlights: ["#f4e3a6", "#fff6e6"],
    phrases: ["creating…", "laying the path…", "raising the blades…", "opening the irises…", "finished"]
  };

  const rr = (a, b) => random(a, b);
  const pickOne = (arr) => arr[Math.floor(random(arr.length))];
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function mixHex(a, b, t) { const A = hexRgb(a), B = hexRgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  function hexHsl(hex) {
    const [r, g, b] = hexRgb(hex).map((v) => v / 255);
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min); if (max === r) h = (g - b) / d + (g < b ? 6 : 0); else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h /= 6; }
    return [h, s, l];
  }
  function hslHex(h, s, l) {
    const f = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
    let r, g, b;
    if (s === 0) { r = g = b = l; } else { const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; r = f(p, q, h + 1 / 3); g = f(p, q, h); b = f(p, q, h - 1 / 3); }
    return '#' + [r, g, b].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  }
  function vivid(hex, amt) { if (!amt) return hex; const [h, s, l] = hexHsl(hex); return hslHex(h, s + (1 - s) * amt, l - (l - 0.45) * amt * 0.5); }

  function jitterEllipse(cx, cy, rx, ry, n, jitter, rot = 0) {
    const pts = [], a0 = rr(0, TWO_PI), cr = Math.cos(rot), sr = Math.sin(rot);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TWO_PI, k = 1 + rr(-jitter, jitter);
      const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
      pts.push([cx + x * cr - y * sr, cy + x * sr + y * cr]);
    }
    return pts;
  }
  function rosette(cx, cy, r, lobes, inner, rot = 0, jit = 0.05) {
    const n = Math.max(24, lobes * 6), pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TWO_PI, k = inner + (1 - inner) * (0.5 + 0.5 * Math.cos(lobes * a));
      const rad = r * k * (1 + rr(-jit, jit));
      pts.push([cx + Math.cos(a + rot) * rad, cy + Math.sin(a + rot) * rad]);
    }
    return pts;
  }
  function bandPolygon(y0, y1, wobble, n = 9) {
    const top = [], bottom = [];
    for (let i = 0; i <= n; i++) { const x = -10 + (W + 20) * (i / n); top.push([x, y0 + rr(-wobble, wobble)]); bottom.push([x, y1 + rr(-wobble, wobble)]); }
    return top.concat(bottom.reverse());
  }
  const bboxOf = (pts, pad) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    return [Math.max(0, Math.floor(x0 - pad)), Math.max(0, Math.floor(y0 - pad)), Math.min(W, Math.ceil(x1 + pad)), Math.min(H, Math.ceil(y1 + pad))];
  };

  function fillStyle(color, opacity, bleed, texture, border) { brush.noStroke(); brush.noHatch(); brush.noWash(); brush.fill(color, opacity); brush.fillBleed(bleed, 'out'); brush.fillTexture(texture, border); }
  function washStyle(color, opacity) { brush.noStroke(); brush.noHatch(); brush.noFill(); brush.wash(color, opacity); }
  function strokeStyle(name, color, weight) { brush.noFill(); brush.noWash(); brush.noHatch(); brush.set(name, color, weight); }
  const D = (fn, bb, axis, dir, dur, gap = 60) => ({ fn, bb, axis, dir, dur, gap });
  const rdir = () => (random() < 0.5 ? 1 : -1);
  const raxis = () => (random() < 0.5 ? 'x' : 'y');

  function flushWash() {
    brush.noStroke(); brush.noHatch(); brush.noWash();
    brush.fill('#000000', 0); brush.fillBleed(0); brush.fillTexture(0, 0);
    brush.polygon([[-8, -8], [-6, -8], [-6, -6]]);
  }

  function ensureBrushes(scale) {
    if (brushScale !== null) return;
    brush.add('flick', { weight: 0.7, vibration: 0.12, definition: 0.9, quality: 0.8, opacity: 200, spacing: 0.1, pressure: { curve: [0.25, 0.25], min_max: [1.1, 0.85] } });
    brush.add('rim', { weight: 0.45, vibration: 0.35, definition: 0.7, quality: 0.8, opacity: 190, spacing: 0.1, pressure: { curve: [0.15, 0.2], min_max: [1.2, 1] } });
    brush.scaleBrushes(scale);
    brushScale = scale;
  }

  function createEngine(cfg, opts) {
    let buf, paint, canvasEl;
    let strokes = [], idx = 0;
    let startMs = null, phaseIndex = -1, fadeTimer = null, pending = true;

    function setup() {
      W = cfg.width; H = cfg.height; m = Math.min(W, H);
      const cnv = createCanvas(W, H, WEBGL);
      pixelDensity(Math.min(2, displayDensity()));
      canvasEl = cnv.elt || cnv.canvas || document.querySelector('canvas');
      canvasEl.setAttribute('aria-hidden', 'true');
      opts.mount.appendChild(canvasEl);

      ensureBrushes(3 * m / 600);

      // `paint` holds everything finished so far; `buf` is paint plus the stroke
      // being drawn, so each stroke's wet edges mix with the colours underneath.
      paint = createGraphics(W, H, WEBGL);
      buf = createGraphics(W, H, WEBGL);
      paint.imageMode(CORNER); buf.imageMode(CORNER);
      brush.load(buf);
      buf.push(); buf.translate(-W / 2, -H / 2);
      fillStyle('#7a86bd', 200, 0.3, 0.5, 0.3); brush.circle(W / 2, H / 2, 12);
      buf.pop(); buf.clear();
      imageMode(CORNER);
      background(cfg.palette.ground);
      opts.mount.classList.add('ready');
    }

    function load() {
      brush.load(buf);
      randomSeed(cfg.palette.seed); noiseSeed(cfg.palette.seed);
      strokes = cfg.strokes(cfg.palette);
      let cursor = 0;
      for (const s of strokes) { s.seed = Math.floor(random() * 1e9); s.begun = false; s.start = cursor; cursor += s.dur + s.gap; }
      const k = cfg.loopMs / cursor;
      for (const s of strokes) { s.start *= k; s.dur *= k; s.end = s.start + s.dur; }
      idx = 0; phaseIndex = -1;
      paint.background(cfg.palette.ground);
      background(cfg.palette.ground);
    }

    function beginStroke(s) {
      buf.clear();
      buf.push(); buf.translate(-W / 2, -H / 2);
      buf.image(paint, 0, 0, W, H);
      randomSeed(s.seed); noiseSeed(s.seed);
      s.fn();
      flushWash();
      buf.pop();
      s.begun = true; s.p = 0;
    }
    function foldStroke() {
      paint.push(); paint.translate(-W / 2, -H / 2);
      paint.image(buf, 0, 0, W, H);
      paint.pop();
    }
    function revealSlice(s) {
      const [x0, y0, x1, y1] = s.bb;
      if (x1 <= x0 || y1 <= y0 || s.p <= 0) return;
      if (s.axis === 'x') {
        const w = Math.round((x1 - x0) * s.p); if (w <= 0) return;
        const a = s.dir > 0 ? x0 : x1 - w;
        image(buf, a, y0, w, y1 - y0, a, y0, w, y1 - y0);
      } else {
        const h = Math.round((y1 - y0) * s.p); if (h <= 0) return;
        const a = s.dir > 0 ? y0 : y1 - h;
        image(buf, x0, a, x1 - x0, h, x0, a, x1 - x0, h);
      }
    }
    function paintUpTo(t) {
      while (idx < strokes.length && strokes[idx].start <= t) {
        const s = strokes[idx];
        if (!s.begun) beginStroke(s);
        s.p = Math.min(1, (t - s.start) / s.dur);
        if (s.p >= 1) { foldStroke(); idx++; } else break;
      }
    }
    function drawFrame(t) {
      paintUpTo(t);
      image(paint, 0, 0, W, H);
      const s = strokes[idx];
      if (s && s.begun) revealSlice(s);
    }

    function draw() {
      translate(-W / 2, -H / 2);
      if (pending) { pending = false; load(); startMs = millis(); }
      const t = opts.instant ? cfg.loopMs : millis() - startMs;
      drawFrame(Math.min(t, cfg.loopMs));
      updateStatus(Math.min(t / cfg.loopMs, 1));
      if (t >= cfg.loopMs) { noLoop(); opts.onDone && opts.onDone(); }
    }

    /* Paint a new picture with a fresh seed. */
    function repaint(seed) { cfg.palette.seed = seed; pending = true; loop(); }

    function updateStatus(progress) {
      if (!statusEl) return;
      const list = cfg.palette.phrases;
      let i;
      if (progress >= 1) i = list.length - 1;
      else { const active = Math.max(list.length - 1, 1); i = Math.min(Math.floor(progress * active), active - 1); }
      if (i === phaseIndex) return;
      const fresh = phaseIndex === -1;
      phaseIndex = i;
      clearTimeout(fadeTimer);
      if (fresh) { statusEl.classList.remove('fade'); statusEl.textContent = list[i]; return; }
      statusEl.classList.add('fade');
      fadeTimer = setTimeout(() => { statusEl.textContent = list[i]; statusEl.classList.remove('fade'); }, 250);
    }

    return { setup, draw, repaint, get busy() { return pending || isLooping(); } };
  }

  function softBlobDraw(x, y, rx, ry, color, opacity, bleed, texture, rot = 0, jit = 0.12) {
    const w = S.water - 0.5;
    fillStyle(color, Math.round(opacity - w * 60), clamp01(bleed + w * 0.4), clamp01(texture + w * 0.2), 0.3);
    brush.polygon(jitterEllipse(x, y, rx, ry, 14, jit, rot));
  }
  function bloomFill(color, opacity, bleed) { fillStyle(color, opacity, clamp01(bleed + S.water * 0.3), 0.5, 0.4); }
  function bloomShape(x, y, r, lobes, inner, color, bleed = 0.3, solid = 0.72) {
    const rot = rr(0, TWO_PI);
    washStyle(color, 255); brush.polygon(rosette(x, y, r * solid, lobes, inner, rot, 0.08));
    bloomFill(color, 250, bleed); brush.polygon(rosette(x, y, r, lobes, inner, rot, 0.05));
  }
  function centerDot(x, y, r, color, opacity = 250) { washStyle(color, opacity); brush.polygon(jitterEllipse(x, y, r, r * rr(0.85, 1), 12, 0.14)); }
  function flowerCols(C, v = S.vivid) {
    const a = C.accents, h = C.highlights;
    const light = vivid(a[0], v), mid = vivid(a[1] || a[0], v), deep = vivid(a[2] || a[1] || a[0], v);
    return { light, mid, deep, base: a[3] || mixHex(light, '#ffffff', 0.45), center: vivid(h[0] || '#e6b94f', v), pale: h[1] || mixHex(light, '#ffffff', 0.7), shade: mixHex(deep, '#3b3550', 0.45) };
  }
  function foliageCols(C) { const f = C.foliage; return { light: f[3] || mixHex(f[0], '#ffffff', 0.35), mid: f[0], deep: f[1] || f[0], shade: f[2] || mixHex(f[0], '#1f2f2a', 0.5) }; }
  function drawBlossom(x, y, s, F) {
    bloomShape(x, y, s * 0.9, 5, 0.5, random() < 0.5 ? F.light : F.mid, 0.26, 0.74);
    centerDot(x, y, 0.14 * s, F.center, 240);
  }
  function drawStrand(x0, y0, len, sway, color, weight, name = 'flick') {
    brush.field('hand');
    const watery = S.water > 0.6 && random() < (S.water - 0.6) * 1.5;
    strokeStyle(watery ? 'marker' : name, color, weight * S.brushSize * (watery ? 2 : 1));
    brush.spline([[x0, y0], [x0 + sway * 0.5 + rr(-2, 2), y0 + len * 0.5], [x0 + sway, y0 + len]], 0.6);
    brush.noField();
  }
  function flickDraw(x, y, len, a, color, weight) { strokeStyle('flick', color, weight * S.brushSize); brush.line(x - Math.cos(a) * len / 2, y - Math.sin(a) * len / 2, x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2); }

  function dWash(color, opacity) {
    const pts = [[-10, -10], [W + 10, -10], [W + 10, H + 10], [-10, H + 10]];
    return D(() => { washStyle(color, opacity); brush.polygon(pts); }, [0, 0, W, H], 'x', rdir(), 700, 120);
  }
  function dBand(y0, y1, color, opacity, wobble) {
    const pts = bandPolygon(y0, y1, wobble), water = S.water;
    const bleed = 0.25 + water * 0.5, texture = 0.3 + water * 0.5;
    return D(() => { fillStyle(color, opacity, bleed, texture, 0.3); brush.polygon(pts); }, bboxOf(pts, m * 0.25), 'x', rdir(), 600, 100);
  }
  function dBlob(x, y, rx, ry, color, opacity, bleed, texture, rot = 0, jit = 0.12, dur = 420) {
    const big = Math.max(rx, ry), pad = big * 0.9 + 14;
    const bb = [Math.max(0, x - big - pad), Math.max(0, y - big - pad), Math.min(W, x + big + pad), Math.min(H, y + big + pad)];
    return D(() => softBlobDraw(x, y, rx, ry, color, opacity, bleed, texture, rot, jit), bb.map(Math.round), raxis(), rdir(), dur, 80);
  }
  function dStrand(x0, y0, len, sway, color, weight, name) {
    const bb = bboxOf([[x0, y0], [x0 + sway, y0 + len]], 14 + weight * 5 * S.brushSize);
    return D(() => drawStrand(x0, y0, len, sway, color, weight, name), bb, 'y', Math.sign(len) || 1, 120 + Math.abs(len) * 1.2, 30);
  }
  function dMarks(marks, dur = 220, gap = 40) {
    const items = [];
    for (let i = 0; i < marks.length; i += 8) {
      const b = marks.slice(i, i + 8);
      let pts = [];
      for (const d of b) pts = pts.concat(d.pts);
      items.push(D(() => { for (const d of b) { washStyle(d.color, d.op); brush.polygon(d.pts); } }, bboxOf(pts, 10), raxis(), rdir(), dur, gap));
    }
    return items;
  }
  function dFlick(x, y, len, a, color, weight) {
    const bb = bboxOf([[x - Math.cos(a) * len / 2, y - Math.sin(a) * len / 2], [x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2]], 10 + weight * 5);
    const axis = Math.abs(Math.cos(a)) >= Math.abs(Math.sin(a)) ? 'x' : 'y';
    return D(() => flickDraw(x, y, len, a, color, weight), bb, axis, rdir(), 90, 25);
  }
  function dTouches(points, C, count, angleFn, sizeMul = 1) {
    const items = [];
    count = Math.round(count * (0.4 + 0.6 * S.detail));
    for (let i = 0; i < count; i++) {
      const p = points.length ? pickOne(points) : [rr(0, W), rr(0, H), 10];
      const x = p[0] + rr(-p[2], p[2]), y = p[1] + rr(-p[2] * 0.6, p[2] * 0.6);
      const color = random() < 0.85 ? pickOne(C.highlights) : pickOne(C.accents);
      items.push(dFlick(x, y, rr(6, 16) * S.scale * sizeMul * (m / 600) * 3, angleFn(), color, rr(0.6, 1.1) * S.scale));
    }
    return items;
  }

  function buildIrises(C) {
    const out = [], { water, density: dens, scale: sc, detail: det, brushSize: bs } = S;
    const { washes, accents, highlights } = C;
    const F = flowerCols(C), G = foliageCols(C);
    const topY = H * 0.28;
    const pathHalf = (y) => { const t = clamp01((H - y) / (H - topY)); return W * (0.2 - 0.15 * t); };
    const pathX = (y) => W * 0.5 + (1 - clamp01((H - y) / (H - topY))) * W * 0.02;
    const irisCols = [accents[0], accents[1] || accents[0], accents[2] || accents[0], accents[4] || accents[1] || accents[0]];
    const paleIris = accents[3] || mixHex(accents[0], '#ffffff', 0.5);

    // sky, the pale path, a warm core, meadow either side
    if (S.coverage > 0.02) out.push(dWash(washes[0], Math.round(S.coverage * 200)));
    out.push(dBand(-20, topY + H * 0.06, washes[2], Math.round(195 - water * 40), m * 0.033));
    out.push(dBand(topY - H * 0.02, H + 20, washes[3] || washes[1], Math.round(200 - water * 40), m * 0.03));
    const trap = [];
    for (let i = 0; i <= 6; i++) { const y = H + 20 - (H + 20 - topY) * (i / 6); trap.push([pathX(y) - pathHalf(y) * rr(0.9, 1.1), y]); }
    for (let i = 6; i >= 0; i--) { const y = H + 20 - (H + 20 - topY) * (i / 6); trap.push([pathX(y) + pathHalf(y) * rr(0.9, 1.1), y]); }
    out.push(D(() => { fillStyle(washes[1], Math.round(220 - water * 40), 0.3 + water * 0.4, 0.4 + water * 0.4, 0.3); brush.polygon(trap); }, bboxOf(trap, m * 0.2), 'y', -1, 620, 100));
    out.push(dBlob(W * 0.5, H * 0.8, W * 0.12, H * 0.3, washes[0], 170, 0.6, 0.5, 0, 0.15, 480));
    out.push(dBlob(W * 0.5, topY + H * 0.04, W * 0.14, H * 0.06, highlights[1] || '#fff6e6', 160, 0.7, 0.5, 0, 0.2, 420));

    // the beds: soft green masses, then rising blades that keep off the path
    for (const side of [-1, 1]) {
      out.push(dBlob(W * (0.5 + side * 0.33), H * 0.6, W * 0.2, H * 0.22, G.mid, 195, 0.5, 0.6, side * 0.15, 0.12, 400));
      out.push(dBlob(W * (0.5 + side * 0.36), H * 0.86, W * 0.2, H * 0.16, G.deep, 190, 0.5, 0.6, 0, 0.12, 400));
      out.push(dBlob(W * (0.5 + side * 0.24), H * 0.4, W * 0.16, H * 0.1, G.light, 170, 0.6, 0.6, side * 0.3, 0.12, 340));
    }
    const tops = [];
    for (let i = 0; i < Math.round((50 + dens * 110) * (0.35 + 0.65 * det)); i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const y0 = H * (0.34 + 0.7 * Math.pow(random(), 0.8));
      const near = (y0 - topY) / (H - topY);
      const x0 = pathX(y0) + side * (pathHalf(y0) + rr(4, W * 0.36 * (0.4 + 0.6 * near)));
      const len = -H * rr(0.08, 0.26) * (0.3 + near) * (0.8 + sc * 0.2);
      const sway = side * rr(-6, 14) * (m / 600) * 3;
      const color = random() < 0.2 ? G.shade : (random() < 0.5 ? G.deep : (random() < 0.7 ? G.mid : G.light));
      out.push(dStrand(x0, y0, len, sway, color, rr(0.6, 1.1) * sc * (1.5 - 0.5 * det), random() < 0.6 ? 'rim' : 'flick'));
      tops.push({ x: x0 + sway, y: y0 + len, near });
    }

    // iris heads on a subset of the blades: a tall standard over a wider fall
    const heads = [];
    const chosen = tops.slice().sort(() => random() - 0.5).slice(0, Math.round(tops.length * (0.45 + 0.2 * dens)));
    for (const h of chosen) {
      const r = m * rr(0.009, 0.015) * sc * (0.5 + h.near) * bs * (1.3 - 0.3 * det);
      const pale = random() < 0.2;
      const cs = pale ? paleIris : pickOne(irisCols), cf = pale ? mixHex(paleIris, irisCols[1], 0.4) : irisCols[2];
      heads.push({ color: vivid(cf, S.vivid), pts: jitterEllipse(h.x, h.y + r * 0.6, r * 1.5, r * 0.8, 8, 0.2, rr(-0.3, 0.3)), op: Math.round(225 - water * 30) });
      heads.push({ color: vivid(cs, S.vivid), pts: jitterEllipse(h.x, h.y - r * 0.4, r * 0.8, r * 1.4, 8, 0.18, rr(-0.3, 0.3)), op: Math.round(235 - water * 30) });
      if (det > 0.35 && r > m * 0.011) heads.push({ color: highlights[0], pts: jitterEllipse(h.x, h.y + r * 0.4, r * 0.25, r * 0.2, 6, 0.2), op: 235 });
    }
    heads.sort((a, b) => a.pts[0][1] - b.pts[0][1]);
    out.push(...dMarks(heads));

    // a few large irises in the foreground beds, then light falling down the path
    const purpleF = { ...F, light: vivid(irisCols[3], S.vivid), mid: vivid(irisCols[0], S.vivid), deep: vivid(irisCols[2], S.vivid), pale: paleIris };
    for (let i = 0; i < 6 + Math.round(dens * 4); i++) {
      const side = i % 2 === 0 ? -1 : 1, y = H * rr(0.68, 0.96);
      const x = pathX(y) + side * (pathHalf(y) + rr(W * 0.02, W * 0.26));
      const s = m * rr(0.026, 0.04) * sc, pad = s * 2.6 + 14;
      const bb = [Math.max(0, x - pad), Math.max(0, y - pad), Math.min(W, x + pad), Math.min(H, y + pad)].map(Math.round);
      out.push(D(() => {
        washStyle(purpleF.deep, 230);
        brush.polygon(jitterEllipse(x, y + s * 0.5, s * 1.1, s * 0.55, 10, 0.18));
        drawBlossom(x, y - s * 0.2, s * 1.3, purpleF);
      }, bb, raxis(), rdir(), 320, 80));
    }
    const pathPts = [];
    for (let i = 0; i < 10; i++) { const y = rr(topY + 10, H * 0.95); pathPts.push([pathX(y) + rr(-pathHalf(y), pathHalf(y)) * 0.8, y, 10]); }
    out.push(...dTouches(pathPts, C, Math.round(S.touch * 18), () => HALF_PI + rr(-0.2, 0.2)));
    return out;
  }

  const CONFIG = { width: 720, height: 360, loopMs: 9000, palette: PALETTE, strokes: buildIrises };

  const engine = createEngine(CONFIG, {
    mount: sheet,
    instant: reduce,
    onDone: function () { sheet.classList.add('done'); }
  });

  window.setup = function () {
    try { engine.setup(); }
    catch (e) { sheet.closest('.iris')?.classList.add('failed'); noLoop(); }
  };
  window.draw = function () { engine.draw(); };

  // click / tap / Enter: paint a new one
  function again() {
    if (!sheet.classList.contains('done')) return;
    sheet.classList.remove('done');
    engine.repaint(Math.floor(Math.random() * 1e6));
  }
  sheet.addEventListener('click', again);
  sheet.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); again(); } });
})();
