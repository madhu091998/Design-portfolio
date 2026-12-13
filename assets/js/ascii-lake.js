/* A lakeside in coloured ASCII, cycling through the seasons.
   The scene is shaded per character cell, then drawn as glyphs whose density
   follows brightness. Plain canvas 2D, no libraries. */
(function () {
  var cv = document.getElementById("ascii-scene");
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext("2d");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var RAMP = " .:-=+*o#%@";
  var BG = "#070a09";
  var cols = 0, rows = 0, gw = 0, gh = 0, atlas = null, small = null, sctx = null, img = null, glyph = null, prev = null, mask = null, mctx = null;
  var R1, R2, R3, SHORE; // per-column outlines (hills, treeline, shore), fixed per layout

  /* ---------- noise ---------- */
  function hash(i, j) {
    var h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function vn(x, y) {
    var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function fbm(x, y) { return (vn(x, y) * 0.5 + vn(x * 2.03, y * 2.03) * 0.25 + vn(x * 4.1, y * 4.1) * 0.125) / 0.875; }
  function sm(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function hx(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }

  /* ---------- seasons ---------- */
  var SEASONS = [
    { // spring
      skyTop: "#5aa6d8", skyHor: "#cfeedd", cloud: "#f2f6ee", sun: "#fff3c4", ray: 0.55,
      hillFar: "#7fa7b4", hillNear: "#5f9a7a", farTrees: "#3d7a52",
      waterDeep: "#1f7f88", waterHi: "#8fe3dc",
      grassA: "#5aa83a", grassB: "#b8e563", leafDark: "#2f6e22", leafLight: "#d2f47a", leaf: 0.78,
      bark: "#7a5e48", snow: 0, ice: 0, fall: 0.25
    },
    { // summer
      skyTop: "#2f8fd6", skyHor: "#b4ecf2", cloud: "#ffffff", sun: "#fff6cf", ray: 0.8,
      hillFar: "#6c98ad", hillNear: "#3f7f5c", farTrees: "#2c6343",
      waterDeep: "#17788a", waterHi: "#86ecea",
      grassA: "#3f9232", grassB: "#a6dd52", leafDark: "#1a4f1a", leafLight: "#b4ec5c", leaf: 1,
      bark: "#6e5440", snow: 0, ice: 0, fall: 0.35
    },
    { // autumn
      skyTop: "#5f92c4", skyHor: "#f6cf98", cloud: "#f7e3c8", sun: "#ffd89a", ray: 0.7,
      hillFar: "#8a8f9c", hillNear: "#8c6b3d", farTrees: "#9a4f22",
      waterDeep: "#1f6a78", waterHi: "#f0bf74",
      grassA: "#8a7a2a", grassB: "#e0b84a", leafDark: "#8f2a0c", leafLight: "#ffbf48", leaf: 0.85,
      bark: "#6a4e3a", snow: 0, ice: 0, fall: 1
    },
    { // winter
      skyTop: "#6f93b8", skyHor: "#c9d9e8", cloud: "#e4ecf4", sun: "#f4f6ff", ray: 0.3,
      hillFar: "#8ea6c0", hillNear: "#b9cde0", farTrees: "#4d6474",
      waterDeep: "#55798a", waterHi: "#dcecf2",
      grassA: "#a9c0d6", grassB: "#e8f1fa", leafDark: "#3a3430", leafLight: "#6a5e54", leaf: 0.06,
      bark: "#62544a", snow: 1, ice: 0.55, fall: 1
    }
  ];
  SEASONS.forEach(function (s) { for (var k in s) if (typeof s[k] === "string") s[k] = hx(s[k]); });
  var SEASON_S = 7; // seconds per season

  function params(t) {
    var f = (t / SEASON_S) % 4, k = Math.floor(f), b = sm(0.62, 1, f - k);
    var A = SEASONS[k], B = SEASONS[(k + 1) % 4], P = { w: [0, 0, 0, 0] };
    for (var key in A) P[key] = Array.isArray(A[key]) ? mix(A[key], B[key], b) : A[key] + (B[key] - A[key]) * b;
    P.w[k] = 1 - b; P.w[(k + 1) % 4] = b;
    return P;
  }

  /* ---------- particles: petals, pollen, leaves, snow ---------- */
  var parts = [];
  function spawn(p, P, top) {
    var r = Math.random(), w = P.w, type = r < w[0] ? 0 : r < w[0] + w[1] ? 1 : r < w[0] + w[1] + w[2] ? 2 : 3;
    p.type = type;
    if (type === 2) { p.x = 0.08 + Math.random() * 0.34; p.y = 0.08 + Math.random() * 0.3; }      // from the canopy
    else if (type === 1) { p.x = Math.random(); p.y = 0.6 + Math.random() * 0.35; }                // pollen over the grass
    else { p.x = Math.random() * 1.1 - 0.05; p.y = top ? -0.05 : Math.random(); }
    p.vx = (Math.random() - 0.5) * 0.02 + (type === 3 ? 0.004 : 0.012);
    p.vy = type === 3 ? 0.035 + Math.random() * 0.03 : type === 1 ? -0.004 : 0.03 + Math.random() * 0.025;
    p.ph = Math.random() * 6.28;
    p.c = type === 0 ? (Math.random() < 0.5 ? [255, 196, 214] : [255, 244, 240])
        : type === 1 ? [236, 255, 150]
        : type === 2 ? [[255, 120, 40], [235, 70, 25], [255, 190, 60]][Math.floor(Math.random() * 3)]
        : [250, 252, 255];
    p.life = type === 1 ? 2 + Math.random() * 3 : 99;
  }
  for (var i = 0; i < 140; i++) parts.push({ type: -1 });

  /* ---------- layout ---------- */
  function layout() {
    var w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return false;
    var cell = w < 500 ? 3.6 : 4.6;
    cols = Math.max(20, Math.round(w / cell)); rows = Math.max(10, Math.round(h / cell));
    gw = Math.max(2, Math.round((w / cols) * dpr)); gh = Math.max(2, Math.round((h / rows) * dpr));
    cv.width = cols * gw; cv.height = rows * gh;
    atlas = document.createElement("canvas"); atlas.width = gw * RAMP.length; atlas.height = gh;
    var a = atlas.getContext("2d"); a.fillStyle = "#fff"; a.textAlign = "center"; a.textBaseline = "middle";
    a.font = "700 " + Math.round(gh * 1.08) + 'px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    for (var k = 1; k < RAMP.length; k++) a.fillText(RAMP[k], k * gw + gw / 2, gh / 2 + gh * 0.04);
    small = document.createElement("canvas"); small.width = cols; small.height = rows;
    sctx = small.getContext("2d"); img = sctx.createImageData(cols, rows); glyph = new Uint8Array(cols * rows);
    prev = new Uint8Array(cols * rows);
    mask = document.createElement("canvas"); mask.width = cv.width; mask.height = cv.height; mctx = mask.getContext("2d");
    R1 = new Float32Array(cols); R2 = new Float32Array(cols); R3 = new Float32Array(cols); SHORE = new Float32Array(cols);
    for (var x = 0; x < cols; x++) {
      var X = ((x + 0.5) / cols) * 2;
      R1[x] = 0.37 + 0.07 * fbm(X * 1.1 + 2, 1.3) - 0.03 * Math.sin(X * 2.2);
      R2[x] = 0.44 + 0.05 * fbm(X * 1.9 + 9, 2.7);
      R3[x] = HOR - 0.028 * Math.pow(vn(X * 34, 1.1), 1.6) - 0.012;
      SHORE[x] = 0.75 + 0.035 * fbm(X * 2.2 + 5, 0.5) + 0.05 * sm(1.2, 2, X) - 0.03 * sm(0, 0.6, 0.6 - X);
    }
    return true;
  }

  /* ---------- the scene, one cell at a time ---------- */
  var SUN_X = 1.62, SUN_Y = 0.13, HOR = 0.52;
  function shade(X, v, t, P, out, x) {
    var c, k;
    // sky + clouds + sun
    c = mix(P.skyTop, P.skyHor, sm(0, HOR, v));
    var cl = sm(0.6, 0.86, fbm(X * 1.4 + t * 0.025, v * 5.5 + 3)) * (1 - sm(0.25, HOR, v));
    c = mix(c, P.cloud, cl * 0.5);
    var dx = X - SUN_X, dy = (v - SUN_Y) * 1.2, d2 = dx * dx + dy * dy;
    var glow = Math.exp(-d2 * 70) * 0.55 + Math.exp(-d2 * 420) * 0.7;
    c = mix(c, P.sun, Math.min(1, glow));
    // far hills, near hills, the treeline on the far shore
    var r1 = R1[x];
    if (v > r1) { c = mix(P.hillFar, P.skyHor, 0.35 - (v - r1) * 0.8); if (P.snow > 0 && v < r1 + 0.03 + 0.03 * vn(X * 12, 4)) c = mix(c, [245, 248, 252], P.snow * 0.8); }
    var r2 = R2[x];
    if (v > r2) { c = mix(P.hillNear, P.hillFar, 0.3); c = mix(c, c.map(function (q) { return q * 0.82; }), vn(X * 14, v * 18)); }
    var r3 = R3[x];
    if (v > r3 && v <= HOR) c = mix(P.farTrees, [20, 30, 25], vn(X * 50, v * 60) * 0.35);

    // the lake
    var shore = SHORE[x];
    if (v > HOR && v < shore) {
      var depth = (v - HOR) / (shore - HOR);
      c = mix(P.waterDeep, mix(P.skyHor, P.waterDeep, 0.55), 0.45 - depth * 0.35);
      var rip = vn(X * 5 - t * 0.18, v * 70 + Math.sin(X * 3 + t) * 0.4);
      c = mix(c, P.waterHi, sm(0.55, 0.95, rip) * 0.45);
      var col = Math.exp(-Math.pow((X - SUN_X) * 2.6, 2));
      var sp = vn(X * 70 + t * 1.4, v * 90 - t * 0.6);
      if (sp > 0.86 - col * 0.12) c = mix(c, [255, 255, 245], (sp - 0.8) * 4 * (0.35 + col));
      if (P.ice > 0) c = mix(c, [214, 232, 240], P.ice * (0.55 + 0.45 * vn(X * 6, v * 30)));
      // a little jetty
      if (X > 1.18 && X < 1.58 && v > 0.645 && v < 0.672) c = mix([120, 86, 56], [178, 138, 92], vn(X * 60, 2)) , c = mix(c, [240, 244, 248], P.snow * 0.85);
      if ((Math.abs(X - 1.22) < 0.008 || Math.abs(X - 1.38) < 0.008 || Math.abs(X - 1.54) < 0.008) && v >= 0.672 && v < 0.705) c = [70, 52, 38];
      if (X > 1.18 && X < 1.58 && v >= 0.705 && v < 0.735) c = mix(c, [40, 50, 50], 0.3 * vn(X * 30, v * 50 - t));
    }

    // the meadow
    if (v >= shore) {
      var g = mix(P.grassA, P.grassB, fbm(X * 3, v * 6));
      var wind = 0.5 + 0.5 * Math.sin(X * 9 - t * 1.7 + v * 8 + vn(X * 2, v * 3) * 4);
      var blades = vn(X * 110, v * 16 + Math.sin(t * 2 + X * 4) * 0.4);
      g = mix(g, g.map(function (q) { return Math.min(255, q * 1.35); }), wind * 0.5 * blades);
      g = mix(g, g.map(function (q) { return q * 0.6; }), (1 - blades) * 0.35);
      if (P.w[0] > 0 && hash(Math.floor(X * 160), Math.floor(v * 90)) > 0.982) g = mix(g, [255, 214, 232], P.w[0]);
      g = mix(g, [226, 238, 250], P.snow * (0.7 + 0.3 * vn(X * 20, v * 20)));
      // the tree's shadow
      var sh = Math.pow((X - 0.62) / 0.42, 2) + Math.pow((v - 0.88) / 0.07, 2);
      if (sh < 1) g = mix(g, g.map(function (q) { return q * 0.5; }), (1 - sh) * 0.7 * (0.25 + 0.75 * P.leaf));
      c = g;
    }

    // light rays from the sun
    var ang = Math.atan2(v - SUN_Y, X - SUN_X);
    var ray = Math.pow(0.5 + 0.5 * Math.sin(ang * 34 + vn(ang * 6, t * 0.12) * 5), 5) * sm(1.6, 0.2, Math.sqrt(d2)) * P.ray;
    c = mix(c, P.sun, ray * 0.38);

    // the tree: trunk, branches, canopy
    var tx = 0.36 + 0.035 * Math.sin(v * 5.5), tw = 0.032 + 0.05 * sm(0.78, 0.96, v) + 0.01 * sm(0.4, 0.1, v);
    var onTrunk = v > 0.2 && v < 0.93 && Math.abs(X - tx) < tw;
    var leaves = 0, lit = 0;
    var e1 = Math.pow((X - 0.42) / 0.5, 2) + Math.pow((v - 0.2) / 0.2, 2);
    var e2 = Math.pow((X - 0.12) / 0.32, 2) + Math.pow((v - 0.3) / 0.16, 2);
    var e3 = Math.pow((X - 0.72) / 0.3, 2) + Math.pow((v - 0.3) / 0.13, 2);
    var e = Math.min(e1, e2, e3) - 1 + 0.75 * (fbm(X * 3 + 4, v * 6) - 0.5);
    var sway = Math.sin(t * 0.9 + v * 3) * 0.012 * (1 - v);
    if (e < 0) {
      var ln = fbm((X + sway) * 9, v * 18);
      var clump = fbm((X + sway) * 5 + 11, v * 10);
      if (ln < P.leaf * 0.98 && clump > 0.3) {
        leaves = 1;
        var dir = sm(-0.6, 0.9, (X - 0.2) * 0.8 - (v - 0.25) * 2.5);
        lit = sm(0.35, 0.78, clump) * 0.55 + dir * 0.35 + (vn(X * 34 + t * 1.3, v * 60) - 0.5) * 0.35;
      }
      var br = Math.abs(vn(X * 7 + v * 4, v * 9) - 0.5);
      if (!leaves && br < 0.045 && e < -0.15) { c = mix(P.bark, [255, 255, 255], P.snow * 0.5 * sm(0.03, 0, br)); }
    }
    if (onTrunk) {
      var side = (X - tx) / tw;
      c = mix(P.bark, P.bark.map(function (q) { return Math.min(255, q * 1.9); }), sm(-0.2, 1, side) * 0.7);
      c = mix(c, c.map(function (q) { return q * 0.65; }), vn(X * 90, v * 7));
      if (P.snow > 0 && side > 0.3 && vn(X * 40, v * 30) > 0.6) c = mix(c, [235, 240, 245], P.snow * 0.6);
    }
    if (leaves) {
      c = mix(P.leafDark, P.leafLight, Math.min(1, lit));
      if (P.snow > 0) c = mix(c, [240, 244, 248], P.snow * 0.7);
    }
    out[0] = c[0]; out[1] = c[1]; out[2] = c[2];
  }

  var tmp = [0, 0, 0];
  function render(t, dt) {
    var P = params(t), data = img.data, n = 0;
    for (var y = 0; y < rows; y++) {
      var v = (y + 0.5) / rows;
      for (var x = 0; x < cols; x++, n++) {
        var X = ((x + 0.5) / cols) * 2;
        shade(X, v, t, P, tmp, x);
        data[n * 4] = tmp[0]; data[n * 4 + 1] = tmp[1]; data[n * 4 + 2] = tmp[2]; data[n * 4 + 3] = 255;
      }
    }
    // particles, drawn straight into their cells
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.type < 0) { spawn(p, P, false); continue; }
      var rate = p.type === 2 ? P.fall * P.w[2] : P.w[p.type];
      p.ph += dt * 3; p.life -= dt;
      p.x += (p.vx + Math.sin(p.ph) * 0.01) * dt; p.y += p.vy * dt + (p.type === 1 ? Math.sin(p.ph * 0.7) * 0.004 * dt : 0);
      if (p.y > 1.02 || p.x > 1.05 || p.x < -0.05 || p.y < -0.1 || p.life < 0 || (Math.random() < 0.02 && rate < 0.15)) { if (Math.random() < Math.max(0.05, rate)) spawn(p, P, true); else p.type = -1; continue; }
      if (rate < 0.08) continue;
      var cx = Math.floor(p.x * cols), cy = Math.floor(p.y * rows);
      if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
      var j = (cy * cols + cx) * 4, a = Math.min(1, rate * 1.4) * (p.type === 1 ? 0.5 + 0.5 * Math.sin(p.ph * 2) : 1);
      data[j] += (p.c[0] - data[j]) * a; data[j + 1] += (p.c[1] - data[j + 1]) * a; data[j + 2] += (p.c[2] - data[j + 2]) * a;
    }
    // brightness picks the glyph; colour is lifted a little because a glyph only covers part of its cell
    for (n = 0; n < cols * rows; n++) {
      var r = data[n * 4], g = data[n * 4 + 1], b = data[n * 4 + 2];
      var lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
      var dither = (hash(n, Math.floor(t * 3)) - 0.5) * 0.12;
      glyph[n] = Math.max(3, Math.min(RAMP.length - 1, Math.floor((0.42 + 0.58 * Math.pow(lum, 0.75)) * (RAMP.length - 0.01) + dither * RAMP.length * 0.25)));
      // lift and saturate: a glyph only covers part of its cell
      var L = lum * 255, lift = 1.3 + (1 - lum) * 0.3, sat = 1.35;
      data[n * 4] = Math.max(0, Math.min(255, (L + (r - L) * sat) * lift));
      data[n * 4 + 1] = Math.max(0, Math.min(255, (L + (g - L) * sat) * lift));
      data[n * 4 + 2] = Math.max(0, Math.min(255, (L + (b - L) * sat) * lift));
    }
    sctx.putImageData(img, 0, 0);

    for (y = 0, n = 0; y < rows; y++) for (x = 0; x < cols; x++, n++) {
      if (glyph[n] === prev[n]) continue;
      prev[n] = glyph[n];
      mctx.clearRect(x * gw, y * gh, gw, gh);
      mctx.drawImage(atlas, glyph[n] * gw, 0, gw, gh, x * gw, y * gh, gw, gh);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, cols, rows, 0, 0, cv.width, cv.height);
    // behind the glyphs: a soft glow of the same colours over near-black
    ctx.globalCompositeOperation = "destination-over";
    ctx.globalAlpha = 0.2; ctx.imageSmoothingEnabled = true;
    ctx.drawImage(small, 0, 0, cols, rows, 0, 0, cv.width, cv.height);
    ctx.globalAlpha = 1;
    ctx.fillStyle = BG; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.globalCompositeOperation = "source-over";
  }

  /* ---------- loop: ~24fps, paused off screen ---------- */
  var visible = true, raf = 0, last = 0, acc = 0, clock = SEASON_S * 0.15;
  function frame(now) {
    raf = 0;
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    acc += dt; last = now;
    if (acc >= 1 / 24 || !dt) { clock += acc; render(clock, acc); acc = 0; }
    if (visible) raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } }

  if (!layout()) return;
  if (reduce) { render(SEASON_S * 1.3, 0); }
  else {
    for (var w = 0; w < 120; w++) { var P0 = params(clock); parts.forEach(function (p) { if (p.type < 0) spawn(p, P0, false); }); }
    start();
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) start(); }).observe(cv);
  }
  if ("ResizeObserver" in window) {
    var rw = cv.clientWidth;
    new ResizeObserver(function () { if (Math.abs(cv.clientWidth - rw) < 2) return; rw = cv.clientWidth; if (layout() && reduce) render(SEASON_S * 1.3, 0); }).observe(cv);
  }
})();
