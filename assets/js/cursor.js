/* Site cursor: a small orange arrow with eyes.
     arrow  looks where it is going, blinks, leans with a springy wobble, dozes off when left alone
     link   happy eyes and a few spark lines at the tip
     tag    project tiles: wide eyes and a sticker that types itself and swings behind
     look   images that open larger: turns into one big eye
     bar    running text: a thin reed that bends as you move
   A click squashes it and throws a few confetti strokes.
   The tip always sits exactly on the pointer; only the body and the sticker lag.
   Mouse only. Without JavaScript, on touch, or over native video controls, the normal cursor is used. */
(function () {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var root = document.documentElement;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var NATIVE = "video[controls], input, textarea, select, iframe";
  var CONFETTI = ["#d53e09", "#f5bd3d", "#ee8fb8", "#7aaee0"];

  var css = document.createElement("style");
  css.textContent =
    "html.has-cur, html.has-cur * { cursor: none !important; }" +
    "html.has-cur :is(" + NATIVE + ") { cursor: auto !important; }" +
    ".cur, .cur-pop { position: fixed; left: 0; top: 0; z-index: 2147483000; width: 0; height: 0; pointer-events: none; }" +
    ".cur { opacity: 0; transition: opacity .15s ease; --c: #d53e09; }" +
    ".cur.in { opacity: 1; }" +
    ".cur svg { position: absolute; overflow: visible; }" +
    ".cur-lean, .cur-press { position: absolute; transform-origin: 0 0; }" +
    ".cur-press { transition: scale .35s cubic-bezier(.3,2.2,.5,1); }" +
    ".cur.down .cur-press { scale: 1.08 .74; transition-duration: .07s; }" +
    /* body */
    ".cur-body { left: -3px; top: -3px; width: 36px; height: 36px; scale: 0; opacity: 0; transform-origin: 3px 3px; transition: scale .3s cubic-bezier(.3,1.7,.5,1), opacity .1s ease; filter: drop-shadow(0 1.5px 2px rgba(0,0,0,.2)); }" +
    ".cur:is([data-s=arrow],[data-s=link],[data-s=tag]) .cur-body { scale: 1; opacity: 1; }" +
    ".cur[data-s=tag] .cur-body { scale: 1.1; }" +
    ".cur[data-s=link] .cur-body { scale: .8; }" +
    ".cur-body .edge { fill: #fff; stroke: #fff; stroke-width: 8; stroke-linejoin: round; }" +
    ".cur-body .skin { fill: var(--c); stroke: var(--c); stroke-width: 5; stroke-linejoin: round; }" +
    /* eyes */
    ".cur .open { transition: scale .1s ease; transform-box: fill-box; transform-origin: center; }" +
    ".cur .open .w { fill: #fff; } .cur .open .p { fill: #1a0b05; }" +
    ".cur[data-s=tag] .cur-body .open { scale: 1.2; }" +
    ".cur.blink .open { scale: 1.1 .08 !important; }" +
    ".cur .happy, .cur .shut { fill: none; stroke: #fff; stroke-width: 1.7; stroke-linecap: round; opacity: 0; }" +
    ".cur[data-s=link] .open, .cur.doze .cur-body .open { opacity: 0; }" +
    ".cur[data-s=link] .happy, .cur.doze:not([data-s=link]) .shut { opacity: 1; }" +
    /* sparks at the tip, over links */
    ".cur-spark { left: -14px; top: -14px; width: 28px; height: 28px; opacity: 0; scale: .4; transition: opacity .12s ease, scale .28s cubic-bezier(.3,1.8,.5,1); }" +
    ".cur-spark path { fill: none; stroke: var(--c); stroke-width: 2; stroke-linecap: round; }" +
    ".cur[data-s=link] .cur-spark { opacity: 1; scale: 1; }" +
    /* one big eye */
    ".cur-look { left: -21px; top: -21px; width: 42px; height: 42px; opacity: 0; scale: .3; transition: opacity .1s ease, scale .32s cubic-bezier(.3,1.7,.5,1); filter: drop-shadow(0 2px 4px rgba(0,0,0,.22)); }" +
    ".cur[data-s=look] .cur-look { opacity: 1; scale: 1; }" +
    /* reed on text */
    ".cur-bar { left: -12px; top: -14px; width: 24px; height: 28px; opacity: 0; scale: 1 .3; transition: opacity .1s ease, scale .26s cubic-bezier(.3,1.7,.5,1); }" +
    ".cur-bar path { fill: none; stroke: var(--c); stroke-width: 2.6; stroke-linecap: round; }" +
    ".cur[data-s=bar] .cur-bar { opacity: 1; scale: 1; }" +
    /* sleep */
    ".cur-z { position: absolute; left: 27px; top: -2px; color: var(--c); font: 500 12px/1 'Geist', system-ui, sans-serif; opacity: 0; }" +
    ".cur-z + .cur-z { left: 37px; top: -13px; font-size: 9px; animation-delay: 1.1s !important; }" +
    ".cur.doze:is([data-s=arrow],[data-s=tag]) .cur-z { animation: cur-z 2.4s ease-in-out infinite; }" +
    "@keyframes cur-z { 0% { opacity: 0; transform: translate(-3px, 6px) rotate(-10deg); } 35%, 60% { opacity: 1; } 100% { opacity: 0; transform: translate(4px, -7px) rotate(12deg); } }" +
    /* sticker */
    ".cur-tag { position: absolute; left: 0; top: 0; }" +
    ".cur-tag span { display: block; padding: 8px 13px 9px; border-radius: 13px 17px 14px 18px / 17px 13px 18px 14px; background: #ffd969; color: #0a0a0a; font: 500 13px/1 'Geist', system-ui, sans-serif; letter-spacing: -.005em; white-space: pre; box-shadow: 0 0 0 2px #fff, 0 5px 12px -3px rgba(0,0,0,.28); opacity: 0; scale: .3; rotate: -14deg; transform-origin: 0 0; transition: opacity .1s ease, scale .3s cubic-bezier(.3,1.7,.5,1), rotate .4s cubic-bezier(.3,1.9,.5,1); }" +
    ".cur-tag.flip span { transform-origin: 100% 0; }" +
    ".cur[data-s=tag] .cur-tag span { opacity: 1; scale: 1; rotate: -4deg; }" +
    /* confetti */
    ".cur-pop i { position: absolute; left: -1.25px; top: -4px; width: 2.5px; height: 8px; border-radius: 2px; animation: cur-pop .5s cubic-bezier(.15,.8,.3,1) forwards; }" +
    "@keyframes cur-pop { from { transform: rotate(var(--a)) translateY(-9px) scaleY(.4); opacity: 1; } 60% { opacity: 1; } to { transform: rotate(var(--a)) translateY(var(--d)) scaleY(.2); opacity: 0; } }" +
    (reduce ? ".cur, .cur * { transition: none !important; animation: none !important; }" : "") +
    "@media print { .cur { display: none; } }";
  document.head.appendChild(css);

  var cur = document.createElement("div");
  cur.className = "cur"; cur.setAttribute("aria-hidden", "true"); cur.dataset.s = "arrow";
  var KITE = "M4.5 4.5 L29 13.2 L19.6 19.6 L13.2 29 Z";
  cur.innerHTML = '<div class="cur-tag"><span></span></div>' +
    '<svg class="cur-spark" viewBox="0 0 28 28"><path d="M4.5 13.5H1M7.6 7.6 5 5M13.5 4.5V1"/></svg>' +
    '<div class="cur-lean"><div class="cur-press">' +
    '<svg class="cur-body" viewBox="0 0 36 36"><path class="edge" d="' + KITE + '"/><path class="skin" d="' + KITE + '"/>' +
      '<g class="open"><circle class="w" cx="11.4" cy="12.6" r="3.1"/><circle class="w" cx="18.6" cy="12.6" r="3.1"/><g class="eyes"><circle class="p" cx="11.4" cy="12.6" r="1.6"/><circle class="p" cx="18.6" cy="12.6" r="1.6"/></g></g>' +
      '<path class="happy" d="M9 13.6q2.4-3.4 4.8 0M16.2 13.6q2.4-3.4 4.8 0"/><path class="shut" d="M9 12.2q2.4 2.6 4.8 0M16.2 12.2q2.4 2.6 4.8 0"/></svg>' +
    '<b class="cur-z">z</b><b class="cur-z">z</b></div></div>' +
    '<svg class="cur-look" viewBox="0 0 42 42"><circle cx="21" cy="21" r="19" fill="#d53e09" stroke="#fff" stroke-width="2"/>' +
      '<g class="open"><circle class="w" cx="21" cy="21" r="12"/><g class="big"><circle class="p" cx="21" cy="21" r="6.6"/><path d="M21 18.2v5.6M18.2 21h5.6" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></g></g></svg>' +
    '<svg class="cur-bar" viewBox="0 0 24 28"><path/></svg>';
  document.body.appendChild(cur);
  function $(s) { return cur.querySelector(s); }
  var tag = $(".cur-tag"), label = tag.firstChild, lean = $(".cur-lean"), eyes = $(".eyes"), big = $(".big"), reed = $(".cur-bar path");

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
    if (zoom.has(el)) return "look";
    if (el.closest("a[href], button, [role=button], label, summary")) return "link";
    return onText(x, y) ? "bar" : "arrow";
  }

  var x = 0, y = 0, started = false, inside = false, state = "", raf = 0, last = 0;
  var px = 0, py = 0, vx = 0, vy = 0;                          /* smoothed pointer speed, px/s */
  var turn = 0, turnV = 0;                                     /* body lean, degrees */
  var lx = 0, ly = 0, lvx = 0, lvy = 0;                        /* sticker position and speed */
  var ex = 0, ey = 0, gx = 0, gy = 0;                          /* eyes, and where they rest */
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
      if (s === "link" && !reduce) turnV += 260;               /* a little wiggle hello */
      cur.dataset.s = state = s;
    }
  }

  function clamp(v, m) { return Math.max(-m, Math.min(m, v)); }
  function draw() {
    lean.style.transform = "rotate(" + turn.toFixed(2) + "deg)";
    eyes.setAttribute("transform", "translate(" + (ex * 1.4).toFixed(2) + " " + (ey * 1.4).toFixed(2) + ")");
    big.setAttribute("transform", "translate(" + (ex * 4.4).toFixed(2) + " " + (ey * 4.4).toFixed(2) + ")");
    var b = clamp(vx / 150, 7);                                /* ends of the reed trail, the middle stays on the pointer */
    reed.setAttribute("d", "M" + (12 - b).toFixed(2) + " 2.5Q" + (12 + b).toFixed(2) + " 14 " + (12 - b).toFixed(2) + " 25.5");
    if (state !== "tag") return;
    var left = x + 26 + tagW > innerWidth - 8, up = y + 70 > innerHeight;
    tag.classList.toggle("flip", left);
    tag.style.transformOrigin = left ? "100% 0" : "0 0";
    tag.style.transform = "translate(" + (lx - x + (left ? -tag.offsetWidth - 6 : 24)).toFixed(2) + "px," + (ly - y + (up ? -42 : 27)).toFixed(2) + "px) rotate(" + clamp(lvx / 70, 13).toFixed(2) + "deg)";
  }

  function frame(now) {
    var dt = Math.min(32, Math.max(4, now - (last || now - 16))) / 1000; last = now;
    var k = 1 - Math.exp(-dt * 18);
    vx += ((x - px) / dt - vx) * k; vy += ((y - py) / dt - vy) * k; px = x; py = y;
    if (reduce) { vx = vy = turn = turnV = ex = ey = lvx = lvy = 0; lx = x; ly = y; }
    else {
      /* under-damped springs, in two steps per frame so they stay stable */
      for (var i = 0, h = dt / 2; i < 2; i++) {
        turnV += ((clamp((vx - vy) / 38, 34) - turn) * 240 - turnV * 13) * h; turn += turnV * h;
        lvx += ((x - lx) * 260 - lvx * 21) * h; lx += lvx * h;
        lvy += ((y - ly) * 260 - lvy * 21) * h; ly += lvy * h;
      }
      var sp = Math.hypot(vx, vy), go = Math.min(1, sp / 260);
      ex += ((sp > 20 ? vx / sp * go : gx) - ex) * (1 - Math.exp(-dt * 14));
      ey += ((sp > 20 ? vy / sp * go : gy) - ey) * (1 - Math.exp(-dt * 14));
    }
    draw();
    var busy = Math.abs(vx) + Math.abs(vy) > 3 || Math.abs(turn) + Math.abs(turnV) > .3 || Math.abs(ex - gx) + Math.abs(ey - gy) > .02 ||
      (state === "tag" && (text !== full || Math.abs(x - lx) + Math.abs(y - ly) + Math.abs(lvx) > .3));
    raf = busy && !reduce ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function place() { cur.style.transform = "translate3d(" + x + "px," + y + "px,0)"; }

  /* Small signs of life while it is on screen: blink, glance around, then doze off */
  var idle = 0;
  function stir() { cur.classList.remove("doze"); clearTimeout(idle); if (!reduce) idle = setTimeout(function () { cur.classList.add("doze"); }, 7000); }
  if (!reduce) (function live() {
    setTimeout(function () {
      if (inside && !document.hidden && !cur.classList.contains("doze")) {
        cur.classList.add("blink"); setTimeout(function () { cur.classList.remove("blink"); }, 110);
        var a = Math.random() * 6.28, far = Math.random() < .45 ? 0 : .8;
        gx = Math.cos(a) * far; gy = Math.sin(a) * far; wake();
      }
      live();
    }, 1800 + Math.random() * 2200);
  })();

  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") { inside = false; cur.classList.remove("in"); return; }
    if (!started) start();
    x = e.clientX; y = e.clientY;
    if (!inside) { px = lx = x; py = ly = y; inside = true; }
    place(); update(); stir(); wake();
  }, { passive: true });

  /* Content moves under a still pointer while scrolling */
  var sc = 0;
  window.addEventListener("scroll", function () {
    if (!inside || sc) return;
    sc = requestAnimationFrame(function () { sc = 0; update(); stir(); wake(); });
  }, { passive: true, capture: true });

  function pop() {
    var p = document.createElement("div"), turnBy = Math.random() * 51;
    p.className = "cur-pop"; p.setAttribute("aria-hidden", "true"); p.style.transform = "translate(" + x + "px," + y + "px)";
    for (var i = 0; i < 7; i++) p.innerHTML += '<i style="--a:' + (i * 51.4 + turnBy).toFixed(0) + "deg;--d:" + -(20 + Math.random() * 12).toFixed(0) + "px;background:" + CONFETTI[i % 4] + '"></i>';
    document.body.appendChild(p); setTimeout(function () { p.remove(); }, 520);
  }
  window.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "touch" || !inside) return;
    cur.classList.add("down"); stir();
    if (!reduce && cur.classList.contains("in")) pop();
  }, true);
  ["pointerup", "pointercancel", "dragend", "blur"].forEach(function (n) { window.addEventListener(n, function () { cur.classList.remove("down"); }, true); });
  /* A click can open or close something under the pointer */
  window.addEventListener("click", function () { setTimeout(function () { if (inside) { update(); wake(); } }, 60); }, true);
  root.addEventListener("mouseleave", function () { inside = false; cur.classList.remove("in"); });
  /* Full-screen video covers this layer, so hand back the normal cursor there */
  document.addEventListener("fullscreenchange", function () { if (started) root.classList.toggle("has-cur", !document.fullscreenElement); });
})();
