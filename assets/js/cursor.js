/* Site cursor: a hand-drawn orange outline with a squiggle for a tail. It changes with what is under it.
     arrow  everywhere
     link   links and buttons: an open ring, so the text stays readable
     tag    project tiles: the arrow carries plain orange text that types itself
     plus   images that open larger
     bar    running text
   The tip always sits exactly on the pointer; the body leans slightly and the label trails.
   Mouse only. Without JavaScript, on touch, or over native video controls, the normal cursor is used. */
(function () {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var NATIVE = "video[controls], input, textarea, select, iframe";

  var FONT = document.currentScript.src.replace(/js\/cursor\.js.*$/, "fonts/shantell-sans-latin-500-normal.woff2");   /* Shantell Sans, SIL OFL */

  var css = document.createElement("style");
  css.textContent =
    "@font-face { font-family: 'Shantell Sans'; font-weight: 500; font-display: swap; src: url('" + FONT + "') format('woff2'); }" +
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
    ".cur-body { left: -2.3px; top: -1.6px; width: 30px; height: 30px; scale: .4; opacity: 0; transform-origin: 2.3px 1.6px; transition: scale .22s cubic-bezier(.2,.8,.2,1), opacity .1s ease; }" +
    ".cur:is([data-s=arrow],[data-s=tag]) .cur-body { scale: 1; opacity: 1; }" +
    ".cur-body path { fill: #fff; stroke: var(--c); stroke-width: 1.9; stroke-linejoin: round; stroke-linecap: round; }" +
    ".cur-body .tail { fill: none; }" +
    ".cur-body .edge { stroke: #fff; stroke-width: 4; }" +
    /* ring, on links */
    ".cur-ring { position: absolute; left: -13px; top: -13px; width: 26px; height: 26px; box-sizing: border-box; border: 2.1px solid var(--c); border-radius: 54% 46% 50% 50% / 47% 52% 48% 53%; box-shadow: 0 0 0 1.2px rgba(255,255,255,.85), inset 0 0 0 1.2px rgba(255,255,255,.85); opacity: 0; scale: .4; transition: opacity .1s ease, scale .22s cubic-bezier(.2,.8,.2,1); }" +
    ".cur[data-s=link] .cur-ring { opacity: 1; scale: 1; }" +
    /* plus, on images that open larger */
    ".cur-plus { position: absolute; left: -15px; top: -15px; width: 30px; height: 30px; box-sizing: border-box; border: 2.1px solid var(--c); border-radius: 54% 46% 50% 50% / 47% 52% 48% 53%; background: #fff; box-shadow: 0 0 0 1.2px #fff; opacity: 0; scale: .4; transition: opacity .1s ease, scale .22s cubic-bezier(.2,.8,.2,1); }" +
    ".cur-plus::before, .cur-plus::after { content: ''; position: absolute; left: 7.1px; top: 12px; width: 11.6px; height: 1.9px; border-radius: 2px; background: var(--c); }" +
    ".cur-plus::after { rotate: 90deg; }" +
    ".cur[data-s=plus] .cur-plus { opacity: 1; scale: 1; }" +
    /* bar on text */
    ".cur-bar { left: -12px; top: -14px; width: 24px; height: 28px; opacity: 0; scale: 1 .4; transition: opacity .1s ease, scale .2s cubic-bezier(.2,.8,.2,1); }" +
    ".cur-bar path { fill: none; stroke: var(--c); stroke-width: 2.6; stroke-linecap: round; }" +
    ".cur[data-s=bar] .cur-bar { opacity: 1; scale: 1; }" +
    /* label */
    ".cur-tag { position: absolute; left: 0; top: 0; }" +
    ".cur-tag span { display: block; padding: 2px; color: var(--c); font: 500 15px/1 'Shantell Sans', 'Geist', system-ui, sans-serif; white-space: pre; text-shadow: 1px 0 #fff, -1px 0 #fff, 0 1px #fff, 0 -1px #fff, .7px .7px #fff, -.7px .7px #fff, .7px -.7px #fff, -.7px -.7px #fff; opacity: 0; transition: opacity .12s ease; }" +
    ".cur[data-s=tag] .cur-tag span { opacity: 1; }" +
    (reduce ? ".cur, .cur * { transition: none !important; animation: none !important; }" : "") +
    "@media print { .cur { display: none; } }";
  document.head.appendChild(css);
  if (document.fonts && document.fonts.load) document.fonts.load("500 15px 'Shantell Sans'").catch(function () {});

  var cur = document.createElement("div");
  cur.className = "cur"; cur.setAttribute("aria-hidden", "true"); cur.dataset.s = "arrow";
  var HEAD = '"M3.1 3.4C2.9 2.4 3.7 1.9 4.6 2.3c4.3 1.9 8.3 3.3 12.3 4.7 1.3.5 1.3 1.7.1 2.2-2 .9-3.7 1.3-5 2.7-1.2 1.2-1.7 2.8-2.6 4.7-.6 1.2-1.8 1.1-2.2-.2C6 12 4.2 8 3.1 3.4z"/>';
  var TAIL = '"M12.2 12.4c2.5 1.2 1 3.6 3.2 4.3 2.2.7 2.3-2.2 4.4-1.5s.8 3.5 3 4.3c1.1.4 2-.1 2.7-.9"/>';
  cur.innerHTML = '<div class="cur-tag"><span></span></div>' +
    '<div class="cur-press"><div class="cur-lean">' +
    '<svg class="cur-body" viewBox="0 0 28 28"><path class="edge tail" d=' + TAIL + '<path class="edge" d=' + HEAD + '<path class="tail" d=' + TAIL + '<path d=' + HEAD + '</svg>' +
    '</div><i class="cur-ring"></i><i class="cur-plus"></i></div>' +
    '<svg class="cur-bar" viewBox="0 0 24 28"><path/></svg>';
  document.body.appendChild(cur);
  function $(s) { return cur.querySelector(s); }
  var tag = $(".cur-tag"), label = tag.firstChild, lean = $(".cur-lean"), bar = $(".cur-bar path");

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
    var b = clamp(vx / 500, 2);                                /* ends of the bar trail, the middle stays on the pointer */
    bar.setAttribute("d", "M" + (12 - b).toFixed(2) + " 2.5Q" + (12 + b).toFixed(2) + " 14 " + (12 - b).toFixed(2) + " 25.5");
    if (state !== "tag") return;
    var left = x + 33 + tagW > innerWidth - 8, up = y + 70 > innerHeight;
    tag.style.transformOrigin = left ? "100% 0" : "0 0";
    tag.style.transform = "translate(" + (lx - x + (left ? -tag.offsetWidth - 8 : 30)).toFixed(2) + "px," + (ly - y + (up ? -26 : 12)).toFixed(2) + "px) rotate(" + clamp(lvx / 220, 3).toFixed(2) + "deg)";
  }

  function frame(now) {
    var dt = Math.min(32, Math.max(4, now - (last || now - 16))) / 1000; last = now;
    var k = 1 - Math.exp(-dt * 18);
    vx += ((x - px) / dt - vx) * k; vy += ((y - py) / dt - vy) * k; px = x; py = y;
    if (reduce) { vx = vy = turn = turnV = lvx = lvy = 0; lx = x; ly = y; }
    else {
      /* springs, in two steps per frame so they stay stable; stiff enough to settle without bouncing */
      for (var i = 0, h = dt / 2; i < 2; i++) {
        turnV += ((clamp((vx - vy) / 110, 9) - turn) * 240 - turnV * 29) * h; turn += turnV * h;
        lvx += ((x - lx) * 1100 - lvx * 64) * h; lx += lvx * h;
        lvy += ((y - ly) * 1100 - lvy * 64) * h; ly += lvy * h;
      }
    }
    draw();
    var busy = Math.abs(vx) + Math.abs(vy) > 3 || Math.abs(turn) + Math.abs(turnV) > .3 ||
      (state === "tag" && (text !== full || Math.abs(x - lx) + Math.abs(y - ly) + Math.abs(lvx) > .3));
    raf = busy && !reduce ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function place() { cur.style.transform = "translate3d(" + x + "px," + y + "px,0)"; }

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
