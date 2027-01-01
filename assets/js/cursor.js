/* Site cursor: a small orange arrow with eyes.
     arrow  eyes glance where it is going, and it blinks now and then
     link   the eyes smile
     tag    project tiles: the arrow carries a label that types itself
     plus   images that open larger
     bar    running text
   The tip always sits exactly on the pointer; the body leans slightly and the label trails.
   Mouse only. Without JavaScript, on touch, or over native video controls, the normal cursor is used. */
(function () {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var NATIVE = "video[controls], input, textarea, select, iframe";

  var css = document.createElement("style");
  css.textContent =
    "html.has-cur, html.has-cur * { cursor: none !important; }" +
    "html.has-cur :is(" + NATIVE + ") { cursor: auto !important; }" +
    ".cur { position: fixed; left: 0; top: 0; z-index: 2147483000; width: 0; height: 0; pointer-events: none; }" +
    ".cur { opacity: 0; transition: opacity .15s ease; --c: #d53e09; }" +
    ".cur.in { opacity: 1; }" +
    ".cur svg { position: absolute; overflow: visible; }" +
    ".cur-lean, .cur-press { position: absolute; transform-origin: 0 0; }" +
    ".cur-press { transition: scale .2s cubic-bezier(.2,.8,.2,1); }" +
    ".cur.down .cur-press { scale: .9; }" +
    /* body */
    ".cur-body { left: -2.33px; top: -2.33px; width: 28px; height: 28px; scale: .4; opacity: 0; transform-origin: 2.33px 2.33px; transition: scale .22s cubic-bezier(.2,.8,.2,1), opacity .1s ease; filter: drop-shadow(0 1.5px 2px rgba(0,0,0,.2)); }" +
    ".cur:is([data-s=arrow],[data-s=link],[data-s=tag]) .cur-body { scale: 1; opacity: 1; }" +
    ".cur-body .edge { fill: #fff; stroke: #fff; stroke-width: 8.5; stroke-linejoin: round; }" +
    ".cur-body .skin { fill: var(--c); stroke: var(--c); stroke-width: 5; stroke-linejoin: round; }" +
    /* eyes */
    ".cur .open { transition: scale .1s ease; transform-box: fill-box; transform-origin: center; }" +
    ".cur .open .w { fill: #fff; } .cur .open .p { fill: #1a0b05; }" +
    ".cur.blink .open { scale: 1.1 .08 !important; }" +
    ".cur .happy { fill: none; stroke: #fff; stroke-width: 1.7; stroke-linecap: round; opacity: 0; }" +
    ".cur[data-s=link] .open { opacity: 0; }" +
    ".cur[data-s=link] .happy { opacity: 1; }" +
    /* plus, on images that open larger */
    ".cur-plus { position: absolute; left: -15px; top: -15px; width: 30px; height: 30px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 1.5px #fff, 0 2px 6px rgba(0,0,0,.2); opacity: 0; scale: .4; transition: opacity .1s ease, scale .22s cubic-bezier(.2,.8,.2,1); }" +
    ".cur-plus::before, .cur-plus::after { content: ''; position: absolute; left: 9px; top: 14.1px; width: 12px; height: 1.8px; border-radius: 2px; background: #fff; }" +
    ".cur-plus::after { rotate: 90deg; }" +
    ".cur[data-s=plus] .cur-plus { opacity: 1; scale: 1; }" +
    /* bar on text */
    ".cur-bar { left: -12px; top: -14px; width: 24px; height: 28px; opacity: 0; scale: 1 .4; transition: opacity .1s ease, scale .2s cubic-bezier(.2,.8,.2,1); }" +
    ".cur-bar path { fill: none; stroke: var(--c); stroke-width: 2.6; stroke-linecap: round; }" +
    ".cur[data-s=bar] .cur-bar { opacity: 1; scale: 1; }" +
    /* label */
    ".cur-tag { position: absolute; left: 0; top: 0; }" +
    ".cur-tag span { display: block; padding: 7px 11px 8px; border-radius: 5px 13px 13px 13px; background: var(--c); color: #fff; font: 500 13px/1 'Geist', system-ui, sans-serif; letter-spacing: -.005em; white-space: pre; box-shadow: 0 0 0 1.5px #fff, 0 4px 12px -4px rgba(0,0,0,.28); opacity: 0; scale: .7; transform-origin: 0 0; transition: opacity .12s ease, scale .2s cubic-bezier(.2,.8,.2,1); }" +
    ".cur-tag.flip span { border-radius: 13px 5px 13px 13px; transform-origin: 100% 0; }" +
    ".cur[data-s=tag] .cur-tag span { opacity: 1; scale: 1; }" +
    (reduce ? ".cur, .cur * { transition: none !important; animation: none !important; }" : "") +
    "@media print { .cur { display: none; } }";
  document.head.appendChild(css);

  var cur = document.createElement("div");
  cur.className = "cur"; cur.setAttribute("aria-hidden", "true"); cur.dataset.s = "arrow";
  var KITE = "M4.5 4.5 L29 13.2 L19.6 19.6 L13.2 29 Z";
  cur.innerHTML = '<div class="cur-tag"><span></span></div>' +
    '<div class="cur-lean"><div class="cur-press">' +
    '<svg class="cur-body" viewBox="0 0 36 36"><path class="edge" d="' + KITE + '"/><path class="skin" d="' + KITE + '"/>' +
      '<g class="open"><circle class="w" cx="11.4" cy="12.6" r="3.1"/><circle class="w" cx="18.6" cy="12.6" r="3.1"/><g class="eyes"><circle class="p" cx="11.4" cy="12.6" r="1.6"/><circle class="p" cx="18.6" cy="12.6" r="1.6"/></g></g>' +
      '<path class="happy" d="M9 13.6q2.4-3.4 4.8 0M16.2 13.6q2.4-3.4 4.8 0"/></svg>' +
    '</div></div><i class="cur-plus"></i>' +
    '<svg class="cur-bar" viewBox="0 0 24 28"><path/></svg>';
  document.body.appendChild(cur);
  function $(s) { return cur.querySelector(s); }
  var tag = $(".cur-tag"), label = tag.firstChild, lean = $(".cur-lean"), eyes = $(".eyes"), reed = $(".cur-bar path");

  /* Remember which elements asked for a zoom cursor, before the normal cursor is hidden */
  var zoom = new WeakSet();
  function start() {
    document.body.querySelectorAll("*").forEach(function (el) { if (getComputedStyle(el).cursor === "zoom-in") zoom.add(el); });
    root.classList.add("has-cur"); started = true;
  }

  /* Is the pointer on actual letters, not just inside a wide text block? */
  function onText(x, y) {
    var node, at;
    if (document.caretPositionFromPoint) { var p = document.caretPositionFromPoint(x, y); if (p) { node = p.offsetNode; at = p.offset; } }
    else if (document.caretRangeFromPoint) { var c = document.caretRangeFromPoint(x, y); if (c) { node = c.startContainer; at = c.startOffset; } }
    if (!node || node.nodeType !== 3 || !node.data.trim()) return false;
    var r = document.createRange();
    r.setStart(node, Math.max(0, at - 1)); r.setEnd(node, Math.min(node.length, at + 1));
    return Array.prototype.some.call(r.getClientRects(), function (b) {
      return x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 2 && y <= b.bottom + 2;
    });
  }

  function stateFor(el) {
    if (!el || el.closest(NATIVE)) return "native";
    if (el.closest("a.tile, [data-cursor]")) return "tag";
    if (zoom.has(el)) return "plus";
    if (el.closest("a[href], button, [role=button], label, summary")) return "link";
    return onText(x, y) ? "bar" : "arrow";
  }

  var x = 0, y = 0, started = false, inside = false, state = "", raf = 0, last = 0;
  var px = 0, py = 0, vx = 0, vy = 0;                          /* smoothed pointer speed, px/s */
  var turn = 0, turnV = 0;                                     /* body lean, degrees */
  var lx = 0, ly = 0, lvx = 0, lvy = 0;                        /* sticker position and speed */
  var ex = 0, ey = 0;                                           /* eyes */
  var typing = 0, text = "", full = "", tagW = 0;

  function type(to) {
    if (to === full) return;
    full = to; clearInterval(typing);
    label.textContent = to; tagW = tag.offsetWidth;            /* final width, so the sticker never flips halfway through */
    if (reduce) { text = to; return; }
    text = ""; label.textContent = "";
    typing = setInterval(function () {
      text = full.slice(0, text.length + 1); label.textContent = text;
      if (text === full) clearInterval(typing);
    }, 26);
  }

  function update() {
    var el = document.elementFromPoint(x, y), s = stateFor(el);
    cur.classList.toggle("in", inside && s !== "native");
    if (s === "native") s = "arrow";
    if (s === "tag") {
      var t = el.closest("a.tile, [data-cursor]");
      type(t.dataset.cursor || (t.closest("#work") ? "View case study" : "View project"));
    } else if (state === "tag") { clearInterval(typing); full = ""; }
    if (s !== state) {
      if (s === "tag") { lx = x; ly = y; lvx = lvy = 0; }
      cur.dataset.s = state = s;
    }
  }

  function clamp(v, m) { return Math.max(-m, Math.min(m, v)); }
  function draw() {
    lean.style.transform = "rotate(" + turn.toFixed(2) + "deg)";
    eyes.setAttribute("transform", "translate(" + (ex * 1.2).toFixed(2) + " " + (ey * 1.2).toFixed(2) + ")");
    var b = clamp(vx / 500, 2);                                /* ends of the bar trail, the middle stays on the pointer */
    reed.setAttribute("d", "M" + (12 - b).toFixed(2) + " 2.5Q" + (12 + b).toFixed(2) + " 14 " + (12 - b).toFixed(2) + " 25.5");
    if (state !== "tag") return;
    var left = x + 26 + tagW > innerWidth - 8, up = y + 70 > innerHeight;
    tag.classList.toggle("flip", left);
    tag.style.transformOrigin = left ? "100% 0" : "0 0";
    tag.style.transform = "translate(" + (lx - x + (left ? -tag.offsetWidth - 4 : 19)).toFixed(2) + "px," + (ly - y + (up ? -36 : 21)).toFixed(2) + "px) rotate(" + clamp(lvx / 220, 3).toFixed(2) + "deg)";
  }

  function frame(now) {
    var dt = Math.min(32, Math.max(4, now - (last || now - 16))) / 1000; last = now;
    var k = 1 - Math.exp(-dt * 18);
    vx += ((x - px) / dt - vx) * k; vy += ((y - py) / dt - vy) * k; px = x; py = y;
    if (reduce) { vx = vy = turn = turnV = ex = ey = lvx = lvy = 0; lx = x; ly = y; }
    else {
      /* springs, in two steps per frame so they stay stable; stiff enough to settle without bouncing */
      for (var i = 0, h = dt / 2; i < 2; i++) {
        turnV += ((clamp((vx - vy) / 110, 9) - turn) * 240 - turnV * 29) * h; turn += turnV * h;
        lvx += ((x - lx) * 1100 - lvx * 64) * h; lx += lvx * h;
        lvy += ((y - ly) * 1100 - lvy * 64) * h; ly += lvy * h;
      }
      var sp = Math.hypot(vx, vy), go = Math.min(1, sp / 260);
      ex += ((sp > 20 ? vx / sp * go : 0) - ex) * (1 - Math.exp(-dt * 14));
      ey += ((sp > 20 ? vy / sp * go : 0) - ey) * (1 - Math.exp(-dt * 14));
    }
    draw();
    var busy = Math.abs(vx) + Math.abs(vy) > 3 || Math.abs(turn) + Math.abs(turnV) > .3 || Math.abs(ex) + Math.abs(ey) > .02 ||
      (state === "tag" && (text !== full || Math.abs(x - lx) + Math.abs(y - ly) + Math.abs(lvx) > .3));
    raf = busy && !reduce ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function place() { cur.style.transform = "translate3d(" + x + "px," + y + "px,0)"; }

  /* Blink now and then while it is on screen */
  if (!reduce) (function live() {
    setTimeout(function () {
      if (inside && !document.hidden) {
        cur.classList.add("blink"); setTimeout(function () { cur.classList.remove("blink"); }, 110);
      }
      live();
    }, 3200 + Math.random() * 3000);
  })();

  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") { inside = false; cur.classList.remove("in"); return; }
    if (!started) start();
    x = e.clientX; y = e.clientY;
    if (!inside) { px = lx = x; py = ly = y; inside = true; }
    place(); update(); wake();
  }, { passive: true });

  /* Content moves under a still pointer while scrolling */
  var sc = 0;
  window.addEventListener("scroll", function () {
    if (!inside || sc) return;
    sc = requestAnimationFrame(function () { sc = 0; update(); wake(); });
  }, { passive: true, capture: true });

  window.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "touch" || !inside) return;
    cur.classList.add("down");
  }, true);
  ["pointerup", "pointercancel", "dragend", "blur"].forEach(function (n) { window.addEventListener(n, function () { cur.classList.remove("down"); }, true); });
  /* A click can open or close something under the pointer */
  window.addEventListener("click", function () { setTimeout(function () { if (inside) { update(); wake(); } }, 60); }, true);
  root.addEventListener("mouseleave", function () { inside = false; cur.classList.remove("in"); });
  /* Full-screen video covers this layer, so hand back the normal cursor there */
  document.addEventListener("fullscreenchange", function () { if (started) root.classList.toggle("has-cur", !document.fullscreenElement); });
})();
