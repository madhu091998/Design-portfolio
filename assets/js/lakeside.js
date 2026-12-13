/* Lakeside: a small procedural painting, rendered fresh every frame at low
   resolution and shown as a grid of square dots. Soft light and shade, a
   glow pass, and the four seasons. Plain canvas 2D, no libraries. */
(function () {
  var cv = document.getElementById("lakeside");
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext("2d");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- small maths ---------- */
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
  function fbm(x, y) { return (vn(x, y) * 0.5 + vn(x * 2.03 + 7, y * 2.03) * 0.25 + vn(x * 4.1, y * 4.1 + 3) * 0.125) / 0.875; }
  function sm(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function hx(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }

  /* ---------- seasons ---------- */
  var SEASONS = [
    { // spring
      skyTop: "#5f9ccc", skyHor: "#f3eed2", sun: "#ffe8b4", mist: "#f5efd9", mtnFar: "#9bb7c6", mtnNear: "#6f96a5", snowcap: 0.55,
      farTrees: "#3c6b52", water: "#2d8592", waterDeep: "#15535e", grassLit: "#b4dc62", grassShade: "#3d6a2c",
      larchLit: "#b9e86a", larchShade: "#3f6e25", larch: 0.85, pineLit: "#4f8a55", pineShade: "#1f3d29",
      bark: "#4a3a2e", snow: 0, ice: 0, ray: 0.95, warm: 0
    },
    { // summer
      skyTop: "#3f8bd0", skyHor: "#f7e7c0", sun: "#ffe19c", mist: "#f8ecd0", mtnFar: "#8aaabd", mtnNear: "#5a8597", snowcap: 0.25,
      farTrees: "#2b5a42", water: "#1d8197", waterDeep: "#0d4656", grassLit: "#d2e65e", grassShade: "#3a6226",
      larchLit: "#9fd84c", larchShade: "#24501a", larch: 1, pineLit: "#447f4c", pineShade: "#1c3826",
      bark: "#433428", snow: 0, ice: 0, ray: 1.15, warm: 0.15
    },
    { // autumn
      skyTop: "#6688b2", skyHor: "#f8d39a", sun: "#ffc96e", mist: "#f8e0bc", mtnFar: "#a3a1ac", mtnNear: "#7d7f8e", snowcap: 0.45,
      farTrees: "#6c5a2c", water: "#2a6f82", waterDeep: "#123f4c", grassLit: "#eac35c", grassShade: "#6a4a1e",
      larchLit: "#ffc243", larchShade: "#a2410f", larch: 0.9, pineLit: "#3f6c48", pineShade: "#1e3625",
      bark: "#3f3027", snow: 0, ice: 0, ray: 1.1, warm: 0.6
    }
  ];
  SEASONS.forEach(function (s) { for (var k in s) if (typeof s[k] === "string") s[k] = hx(s[k]); });
  var SEASON_S = 8;
  function params(t) {
    var NS = SEASONS.length, f = (t / SEASON_S) % NS, k = Math.floor(f), b = sm(0.6, 1, f - k);
    var A = SEASONS[k], B = SEASONS[(k + 1) % NS], P = { w: [0, 0, 0, 0] };
    for (var key in A) {
      var a = A[key], c = B[key];
      P[key] = Array.isArray(a) ? [a[0] + (c[0] - a[0]) * b, a[1] + (c[1] - a[1]) * b, a[2] + (c[2] - a[2]) * b] : a + (c - a) * b;
    }
    P.w[k] = 1 - b; P.w[(k + 1) % NS] += b;
    return P;
  }

  /* ---------- buffers ---------- */
  var EDGE, VT = 0, VS = 1, cols = 0, rows = 0, pitch = 0, small, sctx, img, R, G, B, GL, NA, NB, NC, MT1, MT2, FT, SH;
  var HOR = 0.565, SUN_X = 1.42, SUN_Y = 0.24;

  function layout() {
    var w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h) return false;
    var cell = w < 500 ? 2.5 : 3;
    cols = Math.round(w / cell); rows = Math.round(h / cell);
    pitch = Math.max(6, Math.round((w / cols) * dpr));
    cv.width = cols * pitch; cv.height = rows * pitch;
    small = document.createElement("canvas"); small.width = cols; small.height = rows;
    sctx = small.getContext("2d"); img = sctx.createImageData(cols, rows);
    VS = Math.min(1, 2 * rows / cols); VT = Math.max(0, 0.54 - VS / 2);
    var n = cols * rows;
    R = new Float32Array(n); G = new Float32Array(n); B = new Float32Array(n); GL = new Float32Array(n);
    NA = new Float32Array(n); NB = new Float32Array(n); NC = new Float32Array(n);
    for (var y = 0, i = 0; y < rows; y++) for (var x = 0; x < cols; x++, i++) {
      var X = ((x + 0.5) / cols) * 2, v = VT + ((y + 0.5) / rows) * VS;
      NA[i] = fbm(X * 3, v * 6); NB[i] = vn(X * 80, v * 40); NC[i] = fbm(X * 9 + 3, v * 14);
    }
    // edges: a soft, slightly uneven fade into the page; the grid lines fade out with it
    EDGE = new Float32Array(n);
    var mask = document.createElement("canvas"); mask.width = cols; mask.height = rows;
    var mctx = mask.getContext("2d"), mimg = mctx.createImageData(cols, rows);
    for (y = 0, i = 0; y < rows; y++) for (x = 0; x < cols; x++, i++) {
      // a torn, uneven outline: broad lobes, smaller bites, and a little grain at the very edge
      var nz = (fbm(x / rows * 3, y / rows * 3) - 0.5) * 0.16 + (fbm(x / rows * 11 + 7, y / rows * 11 + 2) - 0.5) * 0.08 + (hash(x + 17, y + 91) - 0.5) * 0.025;
      var ex = Math.min(x + 0.5, cols - x - 0.5) / rows * 0.6 + nz, ey = Math.min(y + 0.5, rows - y - 0.5) / rows + nz;
      var f = sm(0.0, 0.1, ex) * sm(0.0, 0.12, ey);       // multiplied, so the corners round off
      EDGE[i] = f;
      mimg.data[i * 4 + 3] = Math.pow(f, 1.6) * 255;
    }
    mctx.putImageData(mimg, 0, 0);
    MT1 = new Float32Array(cols); MT2 = new Float32Array(cols); FT = new Float32Array(cols); SH = new Float32Array(cols);
    for (x = 0; x < cols; x++) {
      X = ((x + 0.5) / cols) * 2;
      var peak = Math.exp(-Math.pow((X - 0.95) * 1.6, 2));
      MT1[x] = 0.36 - 0.13 * peak - 0.05 * fbm(X * 2.2, 1.5) + 0.02 * vn(X * 14, 2);
      MT2[x] = 0.45 - 0.06 * Math.exp(-Math.pow((X - 1.5) * 2.2, 2)) - 0.04 * fbm(X * 3 + 4, 2.5);
      var tip = Math.abs(((X * 26) % 1) - 0.5) * 2;                       // little conifer points on the far shore
      FT[x] = HOR - 0.012 - 0.022 * (1 - tip) * (0.5 + vn(X * 26, 5)) - 0.01 * fbm(X * 4, 1);
      SH[x] = 0.79 - 0.05 * Math.exp(-Math.pow((X - 0.15) * 1.6, 2)) + 0.02 * fbm(X * 3, 6) + 0.025 * sm(1.4, 2, X);
    }
    // the dot grid: thin dark lines around each square, faded out towards the edges
    var tile = document.createElement("canvas"); tile.width = pitch; tile.height = pitch;
    var tc = tile.getContext("2d"), gut = Math.max(1, Math.round(pitch / 6));
    tc.fillStyle = "rgba(14,11,8,0.72)"; tc.fillRect(0, 0, pitch, pitch); tc.clearRect(0, 0, pitch - gut, pitch - gut);
    grid = document.createElement("canvas"); grid.width = cv.width; grid.height = cv.height;
    var gc = grid.getContext("2d");
    gc.fillStyle = gc.createPattern(tile, "repeat"); gc.fillRect(0, 0, grid.width, grid.height);
    gc.globalCompositeOperation = "destination-in"; gc.imageSmoothingEnabled = true;
    gc.drawImage(mask, 0, 0, cols, rows, 0, 0, grid.width, grid.height);
    return true;
  }
  var grid = null;

  /* ---------- the backdrop: sky, sun, mountains, mist (also used for reflections) ---------- */
  var bg = [0, 0, 0];
  function backdrop(X, v, x, P, t) {
    var k = sm(0, HOR, v), r, g, b;
    r = P.skyTop[0] + (P.skyHor[0] - P.skyTop[0]) * k; g = P.skyTop[1] + (P.skyHor[1] - P.skyTop[1]) * k; b = P.skyTop[2] + (P.skyHor[2] - P.skyTop[2]) * k;
    var dx = X - SUN_X, dy = (v - SUN_Y) * 1.3, d2 = dx * dx + dy * dy;
    var glow = Math.exp(-d2 * 8) * 0.32 + Math.exp(-d2 * 50) * 0.4 + Math.exp(-d2 * 500) * 0.8;
    // soft clouds drifting
    var c = sm(0.5, 0.85, fbm(X * 1.3 + t * 0.012, v * 4.5 + 1)) * (1 - sm(0.15, 0.4, v)) * 0.4;
    r += (P.mist[0] - r) * c; g += (P.mist[1] - g) * c; b += (P.mist[2] - b) * c;
    // far mountains, then nearer ridge, each lighter with distance
    var m1 = MT1[x], m2 = MT2[x];
    if (v > m1 - 0.006) {
      var a = sm(m1 - 0.006, m1 + 0.006, v), mr = P.mtnFar[0], mg = P.mtnFar[1], mb = P.mtnFar[2];
      var cap = (1 - sm(m1, m1 + 0.05 + 0.04 * vn(X * 10, 1), v)) * P.snowcap;
      var face = 0.72 + 0.4 * (vn(X * 18 + v * 9, v * 6) - 0.5) + 0.3 * sm(-0.05, 0.15, X - 0.95 + (v - m1) * 0.6);
      mr = (mr + (0.97 - mr) * cap) * face; mg = (mg + (0.98 - mg) * cap) * face; mb = (mb + (1 - mb) * cap) * face;
      var haze = 0.18 + 0.4 * sm(m1, HOR, v);
      mr += (P.skyHor[0] - mr) * haze; mg += (P.skyHor[1] - mg) * haze; mb += (P.skyHor[2] - mb) * haze;
      r += (mr - r) * a; g += (mg - g) * a; b += (mb - b) * a;
    }
    if (v > m2 - 0.006) {
      a = sm(m2 - 0.006, m2 + 0.006, v);
      var nf = 0.8 + 0.35 * (vn(X * 24 + v * 12, v * 9) - 0.5);
      mr = P.mtnNear[0] * nf; mg = P.mtnNear[1] * nf; mb = P.mtnNear[2] * nf;
      cap = (1 - sm(m2, m2 + 0.03, v)) * P.snowcap * 0.7;
      mr += (0.95 - mr) * cap; mg += (0.97 - mg) * cap; mb += (1 - mb) * cap;
      haze = 0.1 + 0.3 * sm(m2, HOR, v);
      mr += (P.skyHor[0] - mr) * haze; mg += (P.skyHor[1] - mg) * haze; mb += (P.skyHor[2] - mb) * haze;
      r += (mr - r) * a; g += (mg - g) * a; b += (mb - b) * a;
    }
    // a band of luminous mist sitting on the far shore
    var mist = Math.exp(-Math.pow((v - (HOR - 0.045)) / 0.075, 2)) * sm(0.25, 0.85, fbm(X * 2.6 + t * 0.03, v * 9 + 3)) * 0.5;
    r += (P.mist[0] - r) * mist; g += (P.mist[1] - g) * mist; b += (P.mist[2] - b) * mist;
    // far treeline
    var ft = FT[x];
    if (v > ft) {
      a = sm(ft, ft + 0.008, v) * (1 - mist * 0.55);
      var tr = P.farTrees[0], tg = P.farTrees[1], tb = P.farTrees[2];
      if (P.warm > 0.3 && vn(X * 26, 9) > 0.55) { tr += (0.85 - tr) * 0.6 * P.warm; tg += (0.55 - tg) * 0.6 * P.warm; tb *= 1 - 0.5 * P.warm; }
      tr += (0.95 - tr) * P.snow * 0.35; tg += (0.97 - tg) * P.snow * 0.35; tb += (1 - tb) * P.snow * 0.35;
      r += (tr - r) * a; g += (tg - g) * a; b += (tb - b) * a;
    }
    r += (P.sun[0] - r) * Math.min(1, glow); g += (P.sun[1] - g) * Math.min(1, glow); b += (P.sun[2] - b) * Math.min(1, glow);
    bg[0] = r; bg[1] = g; bg[2] = b;
    return glow;
  }

  /* ---------- trees ---------- */
  // a conifer silhouette: tiers of drooping branches around a trunk; returns coverage 0..1
  var TREE = { a: 0, tier: 0, side: 0, edge: 0 };
  function conifer(X, v, cx, top, base, halfW, tiers, sway, clump, fine) {
    TREE.a = 0;
    if (v < top || v > base + 0.04) return TREE;
    var h = (v - top) / (base - top);
    var off = sway * (1 - h) * (1 - h);
    var w = halfW * Math.pow(Math.max(0.001, h), 0.9) * (1 - 0.25 * sm(0.92, 1.04, h));
    var dx = X - cx - off, q = Math.abs(dx) / (w + 0.0001);
    // drooping tiers: each layer of branches sags towards its tips
    var ph = (h * tiers + q * 0.45) % 1;
    var outline = 0.84 + 0.12 * Math.pow(ph, 0.6) + (clump - 0.5) * 0.85 + (fine - 0.5) * 0.28 + (dx > 0 ? 0.06 : -0.04);
    TREE.a = (1 - sm(outline - 0.18, outline + 0.06, q)) * sm(top, top + 0.02, v);
    TREE.tier = ph; TREE.side = dx / (w + 0.0001); TREE.edge = sm(outline - 0.35, outline, q);
    return TREE;
  }

  /* ---------- a person on the bank, petting a cat ---------- */
  var FIG = [0, 0, 0];
  function ell(px, py, cx, cy, rx, ry) { var a = (px - cx) / rx, b = (py - cy) / ry; return Math.sqrt(a * a + b * b); }
  function seg(px, py, ax, ay, bx, by) { var dx = bx - ax, dy = by - ay, h = cl(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)), ex = px - ax - dx * h, ey = py - ay - dy * h; return Math.sqrt(ex * ex + ey * ey); }
  function tri(px, py, ax, ay, bx, by, qx, qy) {
    var d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by), d2 = (px - qx) * (by - qy) - (bx - qx) * (py - qy), d3 = (px - ax) * (qy - ay) - (qx - ax) * (py - ay);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  }
  var SWEATER = hx("#b9573c"), DENIM = hx("#3f5170"), HAIR = hx("#2a1a12"), SKIN = hx("#e0a988"), CAT = hx("#2f2d33"), CREAM = hx("#efe4d2"), GOLD = [1, 0.8, 0.45];
  function paint(base, lit, a) {
    // warm side light from the sun (upper right), a touch of golden rim
    var k = 0.72 + 0.5 * lit;
    FIG[0] += (Math.min(1, base[0] * k + GOLD[0] * lit * 0.12) - FIG[0]) * a;
    FIG[1] += (Math.min(1, base[1] * k + GOLD[1] * lit * 0.12) - FIG[1]) * a;
    FIG[2] += (Math.min(1, base[2] * k + GOLD[2] * lit * 0.12) - FIG[2]) * a;
  }
  var FS = 1.9, FX = 1.0, FV = 0.868;   // the pair is drawn at FS times its sketch size, anchored on the bank
  function figures(X, v, t, P, under) {
    X = FX + (X - FX) / FS; v = FV + (v - FV) / FS;
    if (X < 0.93 || X > 1.14 || v < 0.745 || v > 0.875) return 0;
    FIG[0] = under[0]; FIG[1] = under[1]; FIG[2] = under[2];
    var e = 0.0032 / FS * 1.4, cov = 0, d, a;
    function soft(dist, r) { return 1 - sm(r - e, r + e, dist); }
    var stroke = Math.sin(t * 1.7), tilt = 0.004 * sm(0.2, 0.8, 0.5 + 0.5 * Math.sin(t * 0.33));
    // the person, seen from behind
    a = soft(ell(X, v, 1.0, 0.857, 0.036, 0.0115), 1); if (a > 0) { paint(DENIM, sm(0.98, 1.03, X), a); cov = Math.max(cov, a); }
    a = soft(seg(X, v, 0.979, 0.81, 0.972, 0.846), 0.0058); if (a > 0) { paint(SWEATER, 0, a); cov = Math.max(cov, a); }
    a = soft(ell(X, v, 1.0, 0.829, 0.023, 0.03), 1); if (a > 0) { paint(SWEATER, sm(0.99, 1.022, X), a); cov = Math.max(cov, a); }
    var hx2 = 1.057 + 0.006 * stroke, hy2 = 0.832 + 0.0025 * Math.cos(t * 1.7);
    a = soft(seg(X, v, 1.019, 0.809, hx2 - 0.004, hy2), 0.0056); if (a > 0) { paint(SWEATER, 0.5 + 0.5 * sm(1.02, 1.05, X), a); cov = Math.max(cov, a); }
    if (P.snow > 0.3) { a = soft(ell(X, v, 1.0 + tilt * 0.5, 0.801, 0.016, 0.0055), 1) * sm(0.3, 0.6, P.snow); if (a > 0) { paint(CREAM, sm(0.99, 1.015, X), a); cov = Math.max(cov, a); } }
    a = soft(ell(X, v, 1.0 + tilt, 0.786, 0.0125, 0.0135), 1); if (a > 0) { paint(HAIR, sm(0.995, 1.012 + tilt, X) * 0.8, a); cov = Math.max(cov, a); }
    a = soft(ell(X, v, 1.0 + tilt * 1.3, 0.769, 0.0068, 0.0062), 1); if (a > 0) { paint(HAIR, sm(1.0, 1.008, X) * 0.8, a); cov = Math.max(cov, a); }
    if (P.snow > 0.3) { a = soft(ell(X, v, 1.0 + tilt, 0.779, 0.0135, 0.009), 1) * (v < 0.784 ? 1 : 0) * sm(0.3, 0.6, P.snow); if (a > 0) { paint(SWEATER, sm(0.995, 1.012, X), a); cov = Math.max(cov, a); } }
    // the cat beside them, leaning into the hand
    var lean = 0.0015 * (0.5 + 0.5 * stroke);
    a = soft(ell(X, v, 1.077, 0.848, 0.0125, 0.0165), 1); if (a > 0) { paint(CAT, sm(1.07, 1.088, X), a); cov = Math.max(cov, a); }
    var hcx = 1.0775 - lean, hcy = 0.8215;
    a = soft(ell(X, v, hcx, hcy, 0.0105, 0.009), 1); if (a > 0) { paint(CAT, sm(1.072, 1.085, X), a); cov = Math.max(cov, a); }
    var twitch = Math.sin(t * 0.9) > 0.96 ? 0.0015 : 0;
    if (tri(X, v, hcx - 0.0105, hcy - 0.001, hcx - 0.0078, hcy - 0.0205 + twitch, hcx - 0.001, hcy - 0.006) ||
        tri(X, v, hcx + 0.001, hcy - 0.006, hcx + 0.0078, hcy - 0.0205, hcx + 0.0105, hcy - 0.001)) { paint(CAT, sm(1.07, 1.085, X), 1); cov = 1; }
    // tail: curls up and swishes
    d = 1;
    for (var i = 0; i <= 10; i++) {
      var s = i / 10, tx = 1.086 + 0.022 * s, ty = 0.859 - 0.004 * s - 0.02 * s * s + 0.005 * Math.sin(t * 2.2 - s * 3) * s;
      var ddx = X - tx, ddy = v - ty; d = Math.min(d, Math.sqrt(ddx * ddx + ddy * ddy));
    }
    a = soft(d, 0.0029); if (a > 0) { paint(CAT, 0.4, a); cov = Math.max(cov, a); }
    return cov;
  }

  /* ---------- particles: petals, fireflies, larch needles, snow ---------- */
  var parts = [];
  for (var i = 0; i < 160; i++) parts.push({ on: false });
  function spawn(p, P, fresh) {
    var r = Math.random(), w = P.w;
    p.type = r < w[0] ? 0 : r < w[0] + w[1] ? 1 : r < w[0] + w[1] + w[2] ? 2 : 3;
    p.on = true; p.ph = Math.random() * 6.28; p.life = 3 + Math.random() * 6;
    if (p.type === 1) { p.x = Math.random(); p.y = 0.62 + Math.random() * 0.33; p.vx = 0; p.vy = 0; }
    else if (p.type === 2) { p.x = 0.02 + Math.random() * 0.3; p.y = fresh ? Math.random() : 0.05 + Math.random() * 0.5; p.vx = 0.02 + Math.random() * 0.02; p.vy = 0.035 + Math.random() * 0.03; }
    else { p.x = Math.random() * 1.1 - 0.05; p.y = fresh ? Math.random() : -0.03; p.vx = 0.01 + Math.random() * 0.012; p.vy = p.type === 3 ? 0.04 + Math.random() * 0.04 : 0.03 + Math.random() * 0.02; }
    p.c = p.type === 0 ? [1, 0.86, 0.92] : p.type === 1 ? [0.95, 1, 0.6] : p.type === 2 ? (Math.random() < 0.5 ? [1, 0.72, 0.25] : [0.95, 0.5, 0.15]) : [1, 1, 1];
  }

  /* ---------- render one frame ---------- */
  var tmp3 = [0, 0, 0];
  function render(t, dt) {
    var P = params(t), n = 0, x, y;
    var sway = Math.sin(t * 0.7) * 0.012 + Math.sin(t * 1.9) * 0.004;
    for (y = 0; y < rows; y++) {
      var v = VT + ((y + 0.5) / rows) * VS;
      for (x = 0; x < cols; x++, n++) {
        var X = ((x + 0.5) / cols) * 2, r, g, b, a, k, wvis = 1;
        var glow = backdrop(X, v, x, P, t);
        r = bg[0]; g = bg[1]; b = bg[2];
        var shore = SH[x];

        /* the lake: a rippled mirror of the backdrop, a glitter path under the sun */
        if (v > HOR) {
          var depth = (v - HOR) / (shore - HOR + 0.001);
          var wob = (vn(X * 6 + t * 0.25, v * 60) - 0.5) * 0.05 * (0.4 + depth);
          backdrop(X + wob, HOR - (v - HOR) * 1.6 - 0.004, Math.min(cols - 1, Math.max(0, Math.round((X + wob) / 2 * cols - 0.5))), P, t);
          var wr = P.water[0] + (P.waterDeep[0] - P.water[0]) * depth * 0.6, wg = P.water[1] + (P.waterDeep[1] - P.water[1]) * depth * 0.6, wb = P.water[2] + (P.waterDeep[2] - P.water[2]) * depth * 0.6;
          k = 0.5 - depth * 0.25;
          r = wr + (bg[0] - wr) * k; g = wg + (bg[1] - wg) * k; b = wb + (bg[2] - wb) * k;
          var rip = vn(X * 3 - t * 0.12, v * 110 + Math.sin(X * 4 + t * 0.8) * 0.6);
          k = sm(0.62, 0.95, rip) * 0.22; r += (1 - r) * k; g += (1 - g) * k; b += (1 - b) * k;
          var path = Math.exp(-Math.pow((X - SUN_X) * (2.2 - depth), 2));
          var sp = vn(X * 90 + t * 1.6, v * 150 - t * 0.5);
          var glint = sm(0.86 - path * 0.22, 0.98, sp) * (0.25 + path * 1.1) * P.ray;
          GL[n] = glint;
          if (P.ice > 0) { k = P.ice * sm(0.35, 1, depth + 0.25 * (vn(X * 5, v * 20) - 0.5)) * 0.85; r += (0.84 - r) * k; g += (0.9 - g) * k; b += (0.95 - b) * k; }
          /* a moored rowboat, bobbing, with its reflection */
          var bob = Math.sin(t * 1.3) * 0.004, bx = 1.2, by = 0.655 + bob;
          var hull = Math.abs(X - bx) < 0.085 - Math.pow((v - by) / 0.022, 2) * 0.03 && v > by - 0.012 && v < by + 0.014;
          if (hull) { k = v < by - 0.004 ? 0.9 : 0.55; r = 0.42 * k + P.snow * 0.4; g = 0.27 * k + P.snow * 0.42; b = 0.18 * k + P.snow * 0.45; if (v < by - 0.004 && X > bx - 0.07 && X < bx + 0.07) { r = 0.62 + P.snow * 0.3; g = 0.45 + P.snow * 0.45; b = 0.3 + P.snow * 0.6; } }
          var refl = Math.abs(X - bx - wob * 0.6) < 0.08 && v > by + 0.014 && v < by + 0.045;
          if (refl) { r *= 0.62; g *= 0.6; b *= 0.62; }
        } else GL[n] = 0;

        /* the near bank: sunlit and shaded grass */
        var bankTop = shore + 0.012 * (vn(X * 40, 3) - 0.5);
        if (v > bankTop) {
          a = sm(bankTop, bankTop + 0.006, v);
          var lit = sm(0.45, 0.75, NA[n] * 0.7 + NC[n] * 0.3 + 0.15 * Math.sin(X * 3 + t * 0.15)) * (1 - sm(0.84, 1, v) * 0.75) * 0.85;
          lit *= 1 - 0.75 * Math.exp(-Math.pow((X - 0.32) / 0.45, 2) - Math.pow((v - 0.9) / 0.1, 2));   // the larch's shadow
          var wave = 0.5 + 0.5 * Math.sin(X * 10 - t * 1.6 + v * 18 + NC[n] * 5);
          lit *= 0.8; var gr = P.grassShade[0] + (P.grassLit[0] - P.grassShade[0]) * lit, gg = P.grassShade[1] + (P.grassLit[1] - P.grassShade[1]) * lit, gb = P.grassShade[2] + (P.grassLit[2] - P.grassShade[2]) * lit;
          k = (NB[n] - 0.5) * 0.35 + wave * 0.12 * (0.3 + lit);
          gr *= 1 + k; gg *= 1 + k; gb *= 1 + k;
          if (P.w[0] > 0.2 && NB[n] > 0.93 && lit > 0.3) { gr += (1 - gr) * P.w[0]; gg += (0.85 - gg) * P.w[0]; gb += (0.95 - gb) * P.w[0]; }
          r += (gr - r) * a; g += (gg - g) * a; b += (gb - b) * a; wvis *= 1 - a;
        }

        /* shafts of light, falling from the sun towards the lower left */
        var ang = Math.atan2(v - SUN_Y, X - SUN_X), dist = Math.sqrt((X - SUN_X) * (X - SUN_X) + (v - SUN_Y) * (v - SUN_Y));
        var shaft = Math.pow(cl(0.5 + 0.5 * Math.sin(ang * 13 + 1.3 + Math.sin(t * 0.21 + ang * 3) * 0.6)), 3) * sm(0, 0.25, dist) * (1 - sm(0.6, 1.9, dist));
        shaft *= (0.6 + 0.4 * fbm(ang * 4, t * 0.08)) * P.ray * 0.45;
        r += (P.sun[0] - r) * shaft; g += (P.sun[1] - g) * shaft; b += (P.sun[2] - b) * shaft;

        /* the pine on the right, cropped by the frame */
        var T = conifer(X, v, 1.95, -0.06, 1.04, 0.36, 8, sway * 0.6, NC[n], NB[n]);
        var pine = T.a;
        if (pine > 0) {
          // light comes from the lake side (left) and from above each tier; the core stays deep
          var pl = cl(0.1 + (-T.side) * 0.35 + (1 - T.tier) * 0.35 * T.edge + (NB[n] - 0.5) * 0.35 + (NC[n] - 0.5) * 0.3);
          var pr = P.pineShade[0] + (P.pineLit[0] - P.pineShade[0]) * pl, pg = P.pineShade[1] + (P.pineLit[1] - P.pineShade[1]) * pl, pb = P.pineShade[2] + (P.pineLit[2] - P.pineShade[2]) * pl;
          if (P.snow > 0) { k = P.snow * sm(0.6, 0.2, T.tier) * sm(0.45, 0.75, NC[n] * 0.6 + NB[n] * 0.5) * 0.9; pr += (0.9 - pr) * k; pg += (0.94 - pg) * k; pb += (1 - pb) * k; }
          r += (pr - r) * pine; g += (pg - g) * pine; b += (pb - b) * pine;
        }
        wvis *= 1 - pine;

        /* the larch on the left: soft clumps of needles that turn gold, then fall */
        var tx = 0.3 + 0.025 * Math.sin(v * 4);
        var trunk = (1 - sm(0.018, 0.026 + 0.035 * sm(0.84, 1, v), Math.abs(X - tx - sway * 0.4 * (1 - v)))) * sm(0.02, 0.08, v);
        if (trunk > 0) {
          var tl = 0.55 + 0.7 * sm(-0.02, 0.025, X - tx) + (NB[n] - 0.5) * 0.35;
          r += (P.bark[0] * tl - r) * trunk; g += (P.bark[1] * tl - g) * trunk; b += (P.bark[2] * tl - b) * trunk; wvis *= 1 - trunk;
        }
        T = conifer(X, v, tx, -0.06, 0.82, 0.38, 6, sway, NC[n] * 0.6 + NA[n] * 0.4 + (NC[n] - 0.5) * 0.5, NB[n]);
        var crown = T.a;
        // bare twigs: thin sagging strokes along each tier, visible as the needles go
        var twig = crown * (1 - sm(0.05, 0.13, Math.abs(T.tier - 0.55))) * (1 - P.larch * 0.9) * sm(0.08, 0.3, Math.abs(T.side)) * (0.55 + 0.45 * NB[n]);
        if (twig > 0) { var tr2 = P.bark[0] * 1.1 + P.snow * 0.12, tg2 = P.bark[1] * 1.1 + P.snow * 0.13, tb2 = P.bark[2] * 1.1 + P.snow * 0.16; r += (tr2 - r) * twig * 0.85; g += (tg2 - g) * twig * 0.85; b += (tb2 - b) * twig * 0.85; }
        // needles: soft clumps, thinning out as the larch drops them
        var needles = crown * sm(1 - P.larch - 0.05, 1 - P.larch + 0.2, NC[n] * 0.55 + NA[n] * 0.45) * (1 - sm(0.62, 0.8, NB[n] * 0.5 + (1 - NC[n]) * 0.5) * 0.9);
        if (P.larch > 0.02 && needles > 0) {
          var ll = cl(0.18 + T.side * 0.3 + (1 - T.tier) * 0.45 - sm(0.7, 0.95, T.tier) * 0.35 + (NB[n] - 0.5) * 0.5 + (NA[n] - 0.5) * 0.6 + Math.sin(t * 1.1 + NC[n] * 9) * 0.06);
          var lr = P.larchShade[0] + (P.larchLit[0] - P.larchShade[0]) * ll, lg = P.larchShade[1] + (P.larchLit[1] - P.larchShade[1]) * ll, lb = P.larchShade[2] + (P.larchLit[2] - P.larchShade[2]) * ll;
          r += (lr - r) * needles; g += (lg - g) * needles; b += (lb - b) * needles; wvis *= 1 - needles;
        }

        /* foreground reeds in silhouette, swaying */
        var reedH = 0.86 + 0.08 * vn(X * 7, 1) - 0.06 * Math.exp(-Math.pow((X - 1.6) * 3, 2));
        var lean = Math.sin(t * 1.1 + X * 2) * 0.01 * (1 - v) * 4;
        var stalk = vn((X + lean * (1 - (v - reedH) / (1 - reedH))) * 70, 0.5);
        var reedZone = 1 - sm(0.35, 0.7, X) * sm(1.75, 1.4, X);
        if (v > reedH && stalk > 0.62 && reedZone > 0.01) {
          a = sm(reedH, reedH + 0.03, v) * sm(0.62, 0.75, stalk) * 0.9 * reedZone;
          r += (0.04 + P.snow * 0.3 - r) * a; g += (0.07 + P.snow * 0.32 - g) * a; b += (0.05 + P.snow * 0.36 - b) * a;
        }

        /* the two of them, with a soft contact shadow on the grass */
        if (X > FX + (0.93 - FX) * FS && X < FX + (1.14 - FX) * FS && v > FV + (0.745 - FV) * FS && v < 0.9) {
          var cs = 1 - sm(0.5, 1, ell(X, v, FX + 0.035 * FS, FV, 0.075 * FS, 0.01 * FS));
          r *= 1 - 0.35 * cs; g *= 1 - 0.35 * cs; b *= 1 - 0.3 * cs;
          tmp3[0] = r; tmp3[1] = g; tmp3[2] = b;
          var fc = figures(X, v, t, P, tmp3);
          if (fc > 0) { r = FIG[0]; g = FIG[1]; b = FIG[2]; wvis *= 1 - fc; }
        }

        GL[n] *= wvis;
        R[n] = r; G[n] = g; B[n] = b;
      }
    }

    /* soften: a gentle blur gives the painted, slightly out-of-focus quality */
    soften();
    for (n = 0; n < cols * rows; n++) if (GL[n] > 0) { k = GL[n] * 0.9; R[n] += (1 - R[n]) * k; G[n] += (1 - G[n]) * k; B[n] += (0.95 - B[n]) * k; }

    /* particles */
    for (var j = 0; j < parts.length; j++) {
      var p = parts[j];
      if (!p.on) { if (Math.random() < 0.08) spawn(p, P, false); continue; }
      var rate = P.w[p.type];
      p.ph += dt * 2.5; p.life -= dt;
      if (p.type === 1) { p.x += Math.sin(p.ph * 0.6) * 0.01 * dt; p.y += Math.cos(p.ph * 0.5) * 0.008 * dt; }
      else { p.x += (p.vx + Math.sin(p.ph) * 0.012) * dt; p.y += p.vy * dt; }
      if (p.y > 1.02 || p.x > 1.05 || p.life < 0 || rate < 0.05) { p.on = false; continue; }
      var px = Math.floor(p.x * cols), py = Math.floor((p.y - VT) / VS * rows);
      if (px < 0 || py < 0 || px >= cols || py >= rows) continue;
      var m = py * cols + px, al = Math.min(1, rate * 1.3) * (p.type === 1 ? Math.max(0, Math.sin(p.ph * 1.7)) : 0.9);
      R[m] += (p.c[0] - R[m]) * al; G[m] += (p.c[1] - G[m]) * al; B[m] += (p.c[2] - B[m]) * al;
      if (p.type === 1) GL[m] = Math.max(GL[m], al);
    }

    /* glow: blur the brightest light and add it back */
    bloom();

    /* grade: gentle s-curve, warm highlights, vignette; write pixels */
    var d = img.data;
    for (y = 0, n = 0; y < rows; y++) {
      var vy = (y + 0.5) / rows - 0.5;
      for (x = 0; x < cols; x++, n++) {
        var vx = (x + 0.5) / cols - 0.5, vig = 1;
        r = R[n] * vig; g = G[n] * vig; b = B[n] * vig;
        // golden hour: lift the shadows, warm the light, a wash of gold from the sun's side
        var lum = 0.3 * r + 0.59 * g + 0.11 * b;
        var sx = (x + 0.5) / cols * 2 - SUN_X, sv = VT + ((y + 0.5) / rows) * VS - SUN_Y, sun = Math.exp(-(sx * sx + sv * sv) * 2.2) * 0.17;
        r = Math.pow(cl(r), 0.86) * 1.04 + 0.03 + lum * 0.04 + sun * 1.0; g = Math.pow(cl(g), 0.86) * 1.02 + 0.022 + lum * 0.008 + sun * 0.78; b = Math.pow(cl(b), 0.88) * 0.93 + 0.012 - lum * 0.03 + sun * 0.4;
        r = r * r * (3 - 2 * r) * 0.18 + r * 0.82; g = g * g * (3 - 2 * g) * 0.18 + g * 0.82; b = b * b * (3 - 2 * b) * 0.18 + b * 0.82;
        // near the edges, fade smoothly towards the page white
        var fw = 1 - EDGE[n];
        r += (0.988 - r) * fw; g += (0.988 - g) * fw; b += (0.988 - b) * fw;
        d[n * 4] = cl(r) * 255; d[n * 4 + 1] = cl(g) * 255; d[n * 4 + 2] = cl(b) * 255; d[n * 4 + 3] = 255;
      }
    }
    sctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, cols, rows, 0, 0, cv.width, cv.height);
    ctx.drawImage(grid, 0, 0);
  }

  var SB = null;
  function soften() {
    var n = cols * rows, x, y, i, ch, A, o;
    if (!SB || SB.length !== n) SB = new Float32Array(n);
    var chans = [R, G, B];
    for (ch = 0; ch < 3; ch++) {
      A = chans[ch];
      for (y = 0; y < rows; y++) { o = y * cols; for (x = 0; x < cols; x++) { i = o + x; SB[i] = (A[x > 0 ? i - 1 : i] + 2 * A[i] + A[x < cols - 1 ? i + 1 : i]) * 0.25; } }
      for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) { i = y * cols + x; var bl = (SB[y > 0 ? i - cols : i] + 2 * SB[i] + SB[y < rows - 1 ? i + cols : i]) * 0.25; A[i] += (bl - A[i]) * 0.75; }
    }
  }

  var TMP = null;
  function bloom() {
    var n = cols * rows, x, y, i;
    if (!TMP || TMP.length !== n * 2) TMP = new Float32Array(n * 2);
    var A = TMP.subarray(0, n), Bf = TMP.subarray(n);
    for (i = 0; i < n; i++) { var l = 0.3 * R[i] + 0.59 * G[i] + 0.11 * B[i]; A[i] = Math.max(0, l - 0.72) * 2.2 + GL[i] * 0.9; }
    var rad = Math.max(2, Math.round(cols / 60));
    for (var pass = 0; pass < 2; pass++) {
      for (y = 0; y < rows; y++) { var s = 0, o = y * cols; for (x = -rad; x < cols; x++) { if (x + rad < cols) s += A[o + x + rad]; if (x - rad - 1 >= 0) s -= A[o + x - rad - 1]; if (x >= 0) Bf[o + x] = s / (rad * 2 + 1); } }
      for (x = 0; x < cols; x++) { s = 0; for (y = -rad; y < rows; y++) { if (y + rad < rows) s += Bf[(y + rad) * cols + x]; if (y - rad - 1 >= 0) s -= Bf[(y - rad - 1) * cols + x]; if (y >= 0) A[y * cols + x] = s / (rad * 2 + 1); } }
    }
    for (i = 0; i < n; i++) { var gl = A[i] * 0.9; R[i] += gl; G[i] += gl * 0.96; B[i] += gl * 0.86; }
  }

  /* ---------- loop: ~24fps, paused off screen ---------- */
  var visible = true, raf = 0, last = 0, acc = 0, clock = SEASON_S * 0.2;
  function frame(now) {
    raf = 0;
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    acc += dt; last = now;
    if (acc >= 1 / 24 || !dt) { clock += acc; render(clock, acc); acc = 0; }
    if (visible) raf = requestAnimationFrame(frame);
  }
  function start() { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } }

  if (!layout()) return;
  if (reduce) render(SEASON_S * 1.4, 0);
  else {
    var P0 = params(clock);
    parts.forEach(function (p) { if (Math.random() < 0.6) spawn(p, P0, true); });
    start();
    if ("IntersectionObserver" in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) start(); }).observe(cv);
  }
  if ("ResizeObserver" in window) {
    var rw = cv.clientWidth;
    new ResizeObserver(function () { if (Math.abs(cv.clientWidth - rw) < 2) return; rw = cv.clientWidth; if (layout()) render(reduce ? SEASON_S * 1.4 : clock, 0); }).observe(cv);
  }
})();
