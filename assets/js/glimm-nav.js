/* Page transitions with glimm: a soft, see-through band of warm colour drifts across the screen
   when a link opens another page here. It starts on the click, the next page loads underneath it,
   and the new page carries on from the same point on the same timeline, so it reads as one slow
   sweep. Needs assets/js/vendor/glimm.js first. Skipped for reduced motion, without WebGL, for
   links to other sites, same-page anchors, new-tab and modifier clicks, downloads, and any link
   with data-glimm-skip. Links back to the homepage sweep the other way. */
(function () {
  "use strict";
  var G = window.glimm;
  if (!G) return;
  try { if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return; } catch (e) {}

  /* The knobs */
  var KEY = "glimm-handoff";
  var DURATION = 1400;   // ms for the whole crossing, across both pages
  var PEAK = 0.5;        // how solid the band gets at most (0 to 1)
  var HOLD = 0.42;       // if the next page is slow, the band eases to a stop around here and waits
  var palette = G.accentChain(["#F6D29A", "#F2B48C", "#E99A86"]);
  var look = { bandTight: 9, rippleAmount: 0.35, swellAmount: 0.3, waveSpeed: 0.6 };

  var ctrl = null, sweeping = false, dir = "ltr", u = 0;

  function dark() { return document.documentElement.getAttribute("data-theme") === "dark"; }
  function easeInOutSine(x) { return 0.5 - 0.5 * Math.cos(Math.PI * x); }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }
  /* where the band is, and how solid, at point x (0 to 1) of the timeline */
  function draw(x) {
    ctrl.setProgress(0.84 * easeInOutSine(x));   // 0.84 is where the band has just left the screen
    ctrl.setAlpha(PEAK * smooth(x / 0.2) * (1 - smooth((x - 0.72) / 0.28)));
  }

  function shader(direction) {
    if (ctrl) { ctrl.setDirection(direction); return ctrl; }
    var cv = document.createElement("canvas");
    cv.setAttribute("aria-hidden", "true");
    cv.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;z-index:9999;pointer-events:none;";
    (document.body || document.documentElement).appendChild(cv);
    ctrl = G.createShader({ canvas: cv, direction: direction, palette: palette, brightness: dark() ? 0.8 : 1 });
    if (!ctrl) { cv.remove(); return null; }
    ctrl.setBandTight(look.bandTight);
    ctrl.setRippleAmount(look.rippleAmount);
    ctrl.setSwellAmount(look.swellAmount);
    ctrl.setWaveSpeed(look.waveSpeed);
    return ctrl;
  }

  function save(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function take(k) { try { var v = sessionStorage.getItem(k); sessionStorage.removeItem(k); return v; } catch (e) { return null; } }

  /* Arriving from another page: carry on along the timeline and fade out */
  var hand = take(KEY);
  if (hand) {
    try { hand = JSON.parse(hand); } catch (e) { hand = null; }
    if (hand && Date.now() - hand.t < 3000 && shader(hand.dir || "ltr")) {
      var from = Math.min(0.6, hand.u || 0), t0 = performance.now();
      draw(from);
      (function out(now) {
        var x = Math.min(1, from + (now - t0) / DURATION);
        draw(x);
        if (x < 1) requestAnimationFrame(out);
        else { ctrl.setAlpha(0); ctrl.setProgress(0); }
      })(t0);
    }
  }

  function internal(a, e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
    if (a.hasAttribute("download") || a.hasAttribute("data-glimm-skip")) return null;
    var tgt = a.getAttribute("target");
    if (tgt && tgt !== "_self") return null;
    var raw = a.getAttribute("href");
    if (!raw || raw.charAt(0) === "#") return null;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return null; }
    if (!/^(https?|file):$/.test(url.protocol) || url.origin !== location.origin) return null;
    if (url.pathname === location.pathname && url.search === location.search) return null;
    return url.href;
  }

  /* Leaving: start the band, then let the browser load the next page underneath it */
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var href = internal(a, e);
    if (!href) return;
    dir = a.closest(".crumbs") || a.classList.contains("cs-foot-more") || a.hasAttribute("data-glimm-back") ? "rtl" : "ltr";
    if (!shader(dir)) return;
    e.preventDefault();
    sweeping = true;
    u = 0;
    var start = performance.now(), soft = HOLD - 0.1;
    (function run(now) {
      if (!sweeping) return;
      var x = (now - start) / DURATION;
      /* runs at normal speed, then glides to a stop at HOLD if the next page is still loading */
      u = x < soft ? x : soft + 0.1 * (1 - Math.exp(-(x - soft) / 0.1));
      draw(u);
      requestAnimationFrame(run);
    })(start);
    requestAnimationFrame(function () { location.href = href; });
  });

  window.addEventListener("pagehide", function () {
    if (sweeping && ctrl) save(KEY, JSON.stringify({ u: u, dir: dir, t: Date.now() }));
  });
  /* Coming back with the browser's back button: clear any band left on screen */
  window.addEventListener("pageshow", function (e) {
    if (e.persisted && ctrl) { sweeping = false; ctrl.setAlpha(0); ctrl.setProgress(0); }
  });
})();
