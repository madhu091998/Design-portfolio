/* Site cursor. One orange shape that changes with what is under it:
     arrow  everywhere
     tag    project tiles: the arrow carries a label that types itself and swings a little as you move
     dot    links and buttons
     plus   images that open larger
     bar    running text
   The tip always sits exactly on the pointer; only the label trails.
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
    ".cur { position: fixed; left: 0; top: 0; z-index: 2147483000; width: 0; height: 0; pointer-events: none; opacity: 0; transition: opacity .15s ease; --c: #d53e09; }" +
    ".cur.in { opacity: 1; }" +
    ".cur-press { position: absolute; transition: scale .18s cubic-bezier(.2,.8,.2,1); transform-origin: 0 0; }" +
    ".cur.down .cur-press { scale: .84; }" +
    ".cur-press > * { position: absolute; opacity: 0; transition: opacity .12s ease, scale .24s cubic-bezier(.3,1.5,.5,1); }" +
    ".cur-arrow { left: -2.5px; top: -2.5px; width: 24px; height: 24px; overflow: visible; scale: .3; transform-origin: 2.5px 2.5px; filter: drop-shadow(0 1px 1.5px rgba(0,0,0,.18)); }" +
    ".cur-arrow path { fill: var(--c); stroke: var(--c); stroke-width: 2; stroke-linejoin: round; }" +
    ".cur-arrow path:first-child { fill: #fff; stroke: #fff; stroke-width: 4.5; }" +
    ".cur-dot { left: -15px; top: -15px; width: 30px; height: 30px; scale: .3; border-radius: 50%; background: rgba(213,62,9,.16); display: grid; place-items: center; }" +
    ".cur-dot::before { content: ''; grid-area: 1/1; width: 7px; height: 7px; border-radius: 50%; background: var(--c); }" +
    ".cur-plus { left: -15px; top: -15px; width: 30px; height: 30px; scale: .3; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 1.5px #fff, 0 2px 6px rgba(0,0,0,.2); }" +
    ".cur-plus::before, .cur-plus::after { content: ''; position: absolute; left: 9px; top: 14.1px; width: 12px; height: 1.8px; border-radius: 2px; background: #fff; }" +
    ".cur-plus::after { rotate: 90deg; }" +
    ".cur-bar { left: -1.5px; top: -11px; width: 3px; height: 22px; border-radius: 3px; background: var(--c); scale: 1 .3; }" +
    ".cur[data-s=arrow] .cur-arrow, .cur[data-s=tag] .cur-arrow, .cur[data-s=dot] .cur-dot, .cur[data-s=plus] .cur-plus, .cur[data-s=bar] .cur-bar { opacity: 1; scale: 1; }" +
    ".cur-tag { position: absolute; left: 0; top: 0; }" +
    ".cur-tag span { display: block; padding: 7px 11px 8px; border-radius: 4px 13px 13px 13px; background: var(--c); color: #fff; font: 500 13px/1 'Geist', system-ui, sans-serif; letter-spacing: -.005em; white-space: pre; box-shadow: 0 0 0 1.5px #fff, 0 4px 12px -4px rgba(0,0,0,.3); opacity: 0; scale: .5; transform-origin: 0 0; transition: opacity .12s ease, scale .22s cubic-bezier(.3,1.4,.5,1); }" +
    ".cur-tag.flip span { border-radius: 13px 4px 13px 13px; transform-origin: 100% 0; }" +
    ".cur[data-s=tag] .cur-tag span { opacity: 1; scale: 1; }" +
    (reduce ? ".cur, .cur * { transition: none !important; }" : "") +
    "@media print { .cur { display: none; } }";
  document.head.appendChild(css);

  var cur = document.createElement("div");
  cur.className = "cur"; cur.setAttribute("aria-hidden", "true"); cur.dataset.s = "arrow";
  var ARROW = "M2.5 2.5 L20.5 9.3 L12.6 12.6 L9.3 20.5 Z";
  cur.innerHTML = '<div class="cur-tag"><span></span></div><div class="cur-press">' +
    '<svg class="cur-arrow" viewBox="0 0 24 24"><path d="' + ARROW + '"/><path d="' + ARROW + '"/></svg>' +
    '<i class="cur-dot"></i><i class="cur-plus"></i><i class="cur-bar"></i></div>';
  document.body.appendChild(cur);
  var tag = cur.querySelector(".cur-tag"), label = tag.firstChild;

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
    if (el.closest("a[href], button, [role=button], label, summary")) return "dot";
    return onText(x, y) ? "bar" : "arrow";
  }

  var x = 0, y = 0, started = false, inside = false, state = "", typing = 0, text = "", full = "";
  var lx = 0, ly = 0, vx = 0, tilt = 0, side = 0, tagW = 0, raf = 0, last = 0;

  function type(to) {
    if (to === full) return;
    full = to; clearInterval(typing);
    label.textContent = to; tagW = tag.offsetWidth;     /* final width, so the label never flips halfway through */
    if (reduce) return;
    text = ""; label.textContent = "";
    typing = setInterval(function () {
      text = full.slice(0, text.length + 1); label.textContent = text;
      if (text === full) clearInterval(typing);
    }, 24);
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
      if (s === "tag") { lx = x; ly = y; vx = tilt = 0; }
      cur.dataset.s = state = s;
    }
  }

  function frame(now) {
    var dt = Math.min(40, now - (last || now - 16)) / 1000; last = now;
    var k = reduce ? 1 : 1 - Math.exp(-dt * 22), px = lx;
    lx += (x - lx) * k; ly += (y - ly) * k;
    vx = (lx - px) / Math.max(dt, .001);
    var want = reduce ? 0 : Math.max(-9, Math.min(9, vx / 90));
    tilt += (want - tilt) * (1 - Math.exp(-dt * 12));
    var left = x + 16 + tagW > innerWidth - 8, up = y + 50 > innerHeight;
    tag.classList.toggle("flip", left);
    var ox = lx - x + (left ? -tag.offsetWidth - 4 : 16), oy = ly - y + (up ? -34 : 18);
    tag.style.transformOrigin = left ? "100% 0" : "0 0";
    tag.style.transform = "translate(" + ox.toFixed(2) + "px," + oy.toFixed(2) + "px) rotate(" + tilt.toFixed(2) + "deg)";
    var still = Math.abs(x - lx) + Math.abs(y - ly) < .1 && Math.abs(tilt) < .05;
    raf = state === "tag" && !(still && text === full) ? requestAnimationFrame(frame) : 0;
  }
  function wake() { if (state === "tag" && !raf) { last = 0; raf = requestAnimationFrame(frame); } }

  function place() { cur.style.transform = "translate3d(" + x + "px," + y + "px,0)"; }

  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") { inside = false; cur.classList.remove("in"); return; }
    if (!started) start();
    x = e.clientX; y = e.clientY; inside = true;
    place(); update(); wake();
  }, { passive: true });

  /* Content moves under a still pointer while scrolling */
  var sc = 0;
  window.addEventListener("scroll", function () {
    if (!inside || sc) return;
    sc = requestAnimationFrame(function () { sc = 0; update(); wake(); });
  }, { passive: true, capture: true });

  window.addEventListener("pointerdown", function () { cur.classList.add("down"); }, true);
  ["pointerup", "pointercancel", "dragend", "blur"].forEach(function (n) { window.addEventListener(n, function () { cur.classList.remove("down"); }, true); });
  /* A click can open or close something under the pointer */
  window.addEventListener("click", function () { setTimeout(function () { if (inside) { update(); wake(); } }, 60); }, true);
  root.addEventListener("mouseleave", function () { inside = false; cur.classList.remove("in"); });
  /* Full-screen video covers this layer, so hand back the normal cursor there */
  document.addEventListener("fullscreenchange", function () { if (started) root.classList.toggle("has-cur", !document.fullscreenElement); });
})();
